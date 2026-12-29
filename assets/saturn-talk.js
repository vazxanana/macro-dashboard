/* Saturn's follow-ups and bad moments (batch 128): "no, I meant silver", "why?", "the second one", "say that again", going back to a
   subject, a bare "yes" with nothing waiting, and a trader about to act in anger. It only rewords the earlier question or answers in
   words: it runs nothing itself, approves and deletes nothing, and places no order. What it does not recognise it leaves alone.
   The host calls hear() for every message, did() after one it really handled, rewrite() before reading a message and reply() when
   nothing else has taken it. Pure, so it runs in tests without a page. */
(function(root){
  'use strict';
  const flat=s=>String(s||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/^(?:hey |ok |okay )?saturn[,:]? +/,'').replace(/[?!.… ]+$/,'');
  const FRAME=/\b(?:1|2|3|5|10|15|30) ?m(?:in(?:ute)?s?)?\b|\b(?:1|2|4|6|8|12) ?h(?:ours?|r)?\b|\b(?:m(?:1|5|15|30)|h(?:1|4)|d1|w1|daily|weekly|hourly)\b/i;
  const ASKS={price:'price',levels:'levels',trend:'trend',news:'news',headlines:'headlines'};
  const PHRASE={price:m=>m+' price',levels:m=>'levels for '+m,trend:m=>'trend on '+m,range:m=>'daily range of '+m,why:m=>'why is '+m+' moving',heads:m=>m+' headlines'};
  // commands that would add a second copy, take something away or commit something are never run again from a follow-up
  const ONCE=/\b(?:delete|remove|clear|wipe|undo|redo|cancel|approve|confirm|close|send|save|forget|reset|remind(?:er)?|alert|notify|warn|ping|tell me (?:when|if)|buy|sell|log|record|journal|start|stop|routine|replay|session)\b/i;
  const PRICE=/(?:^|[^a-z0-9])(?:\d{3,}(?:[.,]\d+)*|\d+[.,]\d+)(?![a-z0-9])/i;
  const BASIS={
    price:'That is the newest daily candle from the desk’s OANDA feed (mid price, days on UTC), compared with the close of the day before.',
    levels:'The previous day’s high, low and close, and the range of the last five trading days, come from daily candles. The normal day is the 14-day average true range. They are places price has been, not a forecast.',
    trend:'It is the desk’s own structure reading on the daily, 4-hour and 1-hour charts. It describes what has happened and is not a tested signal.',
    range:'Today’s high minus low, set against the 14-day average true range.',
    gap:'The distance from the newest price, and how many average daily ranges (14 days) that is.',
    news:'Those come from the desk’s economic calendar.',
    heads:'Those are headlines filed under that market from the last day and a half.',
    why:'It is the day’s move from daily candles, set beside releases and headlines from the same time. Happening together does not prove one caused the other.',
    results:'Added up from the Obsidian forward paper record, before costs. It is paper, not money.',
    open:'Read from the Obsidian forward paper record. It is paper, not money.',
    closed:'Read from the Obsidian forward paper record, before costs.',
    size:'Money at risk divided by what one lot loses at your stop distance. It assumes standard contract sizes, so check your broker’s.',
    calm:'Because the next trade after a loss is often taken to win it back, and that is when size and stops slip. I don’t know how you feel beyond what you wrote.',
    advice:'Because I can lay out trend, levels and the calendar, but I have no tested way to tell you which way it goes next.',
    session:'Worked out from the clock and the usual opening hours of each city.'
  };
  const WHY='Because of what you wrote. I don’t know your account or how you feel beyond that, and I am not judging either.';
  const STOP_LINE='I can’t place, change or close orders, so nothing was done.';
  const RISK=[
    [/\b(?:kill myself|end my life|hurt myself|suicid\w*|don'?t want to (?:live|be here))\b/,'crisis',
      'I’m really sorry it is this heavy. Please talk to someone now: your local emergency number, or in the UK and Ireland Samaritans on 116 123, any time. Leave the charts closed. Trading can wait; you matter more than any account.'],
    [/\b(?:blew|blown|wiped out|lost (?:everything|it all|all my (?:money|savings)|the (?:whole )?account|my account))\b/,'blown',
      'That hurts, and I won’t dress it up. Don’t try to repair it today: no new deposit and no new trade. When it is quieter, go through the trades one by one and find where size or the stop broke the plan. If this money was needed for bills or was borrowed, tell someone you trust.'],
    [/\b(?:(?:move|moving) (?:my |the |that )?stop(?: ?loss)? (?:further|farther|away|wider)|(?:widen\w*|remove|removing|take off|taking off|drop|cancel) (?:my |the |that )?stop(?: ?loss)?|trad(?:e|ing) (?:with )?(?:no|without (?:a )?) ?stop)\b/,'stop',
      STOP_LINE+' My honest view: don’t move a stop further away or take it off. It was set where the idea is wrong, and widening it only makes the loss bigger. If you were calm when you set it, keep it.'],
    [/\bdoubl(?:e|ing) (?:my |the )?(?:size|lot|lots|position|risk)\b|\bdoubl(?:e|ing) (?:up|down)\b|\bmartingale\b|\b(?:win|make|get) (?:it|that|them|my money|the money) (?:all )?back\b|\brecover (?:it|my loss(?:es)?) (?:now|today|quick\w*|in one)\b/,'chase',
      'Don’t. Raising size to get money back is how one bad day becomes a much bigger one, and the market has no idea what you lost. Close the platform for at least half an hour. If you trade again today, use your normal size or half of it, with a stop. '+STOP_LINE],
    [/\ball[ -]in\b|\bmax(?:imum)? (?:leverage|size|lots?)\b|\bfull (?:margin|port)\b|\b(?:put|bet|risk) (?:it all|everything)\b/,'allin',
      'I won’t encourage that. One ordinary move against you could take the account, however sure it looks. Decide the most you can lose first, then size from your stop: say “lot size for gold” and give me the stop.'],
    [/\bcan'?t (?:lose|miss)\b|\bon (?:a )?(?:fire|roll|hot streak)\b|\bunstoppable\b|\beasy money\b/,'hot',
      'A winning run does not change the odds of the next trade. This is when size tends to creep up, so keep it where your plan has it, stop included.'],
    [/\bcan'?t stop (?:trading|clicking|entering|taking trades)\b|\b(?:i'?m|i am|i keep) (?:chasing|over ?trading)\b/,'compulsive',
      'Then take the choice away for a while: close the platform, not just the chart, and stand up. No setup you miss in the next half hour is worth more than that. If it keeps happening, set a daily limit with your broker so it does not depend on willpower.'],
    [/\b(?:i'?m|i am) (?:so |such an? |a |the )?(?:stupid|idiot|useless|terrible|worst|failure|hopeless|bad at this|terrible trader)\b|\bi (?:suck|hate myself|always (?:lose|mess|screw))\b/,'self',
      'One trade, or one bad day, does not say what kind of trader you are. The useful question is narrower: did the trade follow your plan, with the size and stop you meant? Write that down, then stop looking for now.']
  ];

  function create(deps={}){
    const desk=()=>deps.desk||root.AureumPetDesk;
    let turn=0,last=null,topics=[],spoke=null;
    const called=k=>{const n=desk()?.called?.(k)||k;return n.includes('/')?n:n.toLowerCase();};
    // the shortest run of words in a sentence that names one market
    function namedIn(q){
      const w=String(q).split(/\s+/);
      for(let size=1;size<=3;size++)for(let i=0;i+size<=w.length;i++){
        const span=w.slice(i,i+size).join(' ').replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi,''),k=span&&desk()?.marketIn?.(span.toLowerCase());
        if(k)return {key:k,span};
      }
      return null;
    }
    const onlyMarket=s=>{const n=namedIn(s);return n&&flat(s).replace(flat(n.span),'').replace(/\b(?:the|on|for|one)\b/g,'').trim()===''?n:null;};
    const fresh=()=>last&&last.turn===turn-1;
    const hold=()=>{if(last)last.turn=turn;};

    function hear(){turn++;}
    function did(q,kind,intent){
      if(!q||intent&&['say','calm','help'].includes(intent.intent))return;
      const n=namedIn(q),market=intent?.market||n?.key||null;
      last={turn,q:String(q),kind,intent:intent?.intent||null,market};
      if(kind==='read'){topics=topics.filter(t=>flat(t.q)!==flat(q)).concat({q:String(q),market,intent:last.intent}).slice(-8);}
    }
    function reset(){turn=0;last=null;topics=[];spoke=null;}

    // the earlier question with one thing changed, or an earlier subject again: {ask,note} or {text} (nothing to run), else null
    function rewrite(raw){
      const q=flat(raw);let m;
      // these cannot wait behind a desk reading or a session
      for(const [re,key,text] of RISK.slice(0,2))if(re.test(q)){spoke={turn,why:WHY};return {text};}
      if(m=/^(?:(?:ok(?:ay)? |can we )?(?:go|get|going) back to|back to|return to|what (?:were|was) (?:we|i) saying about) (.+)$/.exec(q)){
        const n=onlyMarket(m[1]);
        const t=n?[...topics].reverse().find(t=>t.market===n.key):/^(?:that|what (?:we|i) (?:was|were) (?:talking about|saying|doing)|the (?:last|previous|other) (?:thing|one|question))$/.test(m[1])?topics.at(-2):null;
        return t?{ask:t.q,note:'Back to “'+t.q+'”, read again now.'}:null;
      }
      if(!fresh())return null;
      if(/^(?:why|but why|why is that|how come)$/.test(q)&&['price','past','range'].includes(last.intent)&&last.market){
        const ask=PHRASE.why(called(last.market));return {ask,note:'Read as “'+ask+'”.'};
      }
      const correct=/^(?:no[,.]? )?(?:sorry[,.]? )?(?:i (?:meant|mean|said)|not that[,.]|actually|make (?:that|it)) +(?:the )?(.+?)(?: instead| one)?$/.exec(q)||/^no[,.]? +(?:the )?(.+?)(?: instead)?$/.exec(q)||/^not .+?[,;] (?:i meant )?(.+)$/.exec(q);
      const same=/^(?:(?:and )?(?:now )?(?:do )?(?:the )?same(?: thing)? (?:for|on|with)|now (?:do (?:it|that) )?(?:for|on)|(?:and )?do (?:it|that) (?:for|on)) +(?:the )?(.+)$/.exec(q)||(last.kind==='do'&&/^(?:and|what about|how about) +(?:on )?(?:the )?(.+)$/.exec(q));
      const part=(correct||same||[])[1];if(!part)return null;
      const market=onlyMarket(part),frame=FRAME.exec(part)?.[0]===part?part:null,kind=correct&&ASKS[part];
      if(!market&&!frame&&!kind)return null;
      // the desk already reads "same for silver" after a question
      if(!correct&&last.kind==='read'&&!frame)return null;
      if(kind){if(!last.market)return null;const ask=(PHRASE[kind==='headlines'?'heads':kind]||(x=>x+' '+kind))(called(last.market));return {ask,note:'Read as “'+ask+'”.'};}
      if(last.kind==='do'&&ONCE.test(last.q))return {text:'I did not repeat the earlier command: running it again could make a second copy or change something else, and nothing from before was taken back. Say the whole command for '+part+'.'};
      const before=namedIn(last.q);let ask=null;
      if(market){
        if(last.kind==='do'&&PRICE.test(last.q)&&market.key!==last.market)return {text:'I did not repeat that: the price in it belonged to the other market. Say it again with a price for '+market.span+'.'};
        if(before)ask=last.q.replace(before.span,called(market.key));
        else if(last.kind==='read'&&PHRASE[last.intent])ask=PHRASE[last.intent](called(market.key));
        else if(last.kind==='do')ask=last.q.replace(/[?!. ]+$/,'')+' on '+called(market.key);
      }else if(last.kind==='do'&&FRAME.test(last.q))ask=last.q.replace(FRAME,part);
      if(!ask||flat(ask)===flat(last.q))return null;
      return {ask,note:'Read as “'+ask+'”.'+(last.kind==='do'?' Anything the earlier one added is still there.':'')};
    }

    // nothing else took the message: words only
    function reply(raw,ctx={}){
      const q=flat(raw),answer=String(ctx.lastAnswer||'').trim();
      if(!q)return null;
      for(const [re,key,text] of RISK)if(re.test(q)){
        // a question about the words (“what is martingale?”) is not a plan to do it
        if(key!=='crisis'&&/^(?:what(?:'s| is| does)|define|explain|how does)\b/.test(q))return null;
        spoke={turn,why:WHY};return text;
      }
      if(/^(?:yes|yeah|yep|sure|ok|okay|do it|do that|go ahead|go on then|proceed|approve|approved|confirm|confirmed|apply it|sounds good|(?:yes )?(?:please )?do (?:it|that))(?: please)?$/.test(q)){
        if(/\?\s*$/.test(answer))return null;   // it answers a question just asked
        return (/^ok/.test(q)?'Okay. ':'')+'Nothing from me is waiting for approval, so I have not done or approved anything. Tell me what you want in a few words.';
      }
      if(/^(?:(?:delete|remove|clear|cancel|close|place|send|submit|execute|take) (?:it|that|them|those|this|all|everything))(?: please| now)?$/.test(q))
        return 'I can’t tell what “'+q.replace(/ (?:please|now)$/,'')+'” refers to, so nothing was deleted, closed or sent. Name the thing, for example “remove your lines”. Orders stay with your broker.';
      if(/^(?:stop|wait|hold on|hang on|never ?mind|forget (?:it|that|about it)|leave it|not now|skip it|cancel that)$/.test(q))
        return 'Okay, I leave it there. That message started nothing; anything already done stays done.';
      if(/^(?:(?:no[,.]? )?(?:that'?s|that is|this is) (?:not (?:what i (?:asked|meant|said|wanted)|right|it)|wrong)|(?:you'?re|you are|you were|you got (?:it|that)) wrong|you (?:misunderstood|didn'?t (?:understand|listen))(?: me)?|(?:you'?re|you are) (?:useless|not helping)|wrong|not what i asked|this is useless|for (?:fuck|god)'?s sake|ffs|wtf)$/.test(q)){
        spoke={turn,why:'I only had your last words to go on.'};hold();
        return 'Sorry, I missed it.'+(last?' The last request I took up was “'+last.q+'”.':'')+' I have changed nothing just now. Say the market and what you want, for example “gold levels”, or “no, I meant silver”.';
      }
      if(/^(?:(?:can you )?(?:say|read|tell me) (?:that|it) again|repeat (?:that|it|the (?:last )?answer)(?: please)?|pardon|come again|what did you (?:just )?say)$/.test(q)){hold();return answer||'I have not answered anything in this conversation yet.';}
      if(/^(?:(?:say (?:it|that) )?(?:shorter|in short|briefly)|(?:that'?s )?too long|tl;?dr|sum(?: it| that)? up|summari[sz]e (?:that|it)|(?:just )?(?:give me )?the short version)$/.test(q)){
        if(!answer)return 'There is no answer to shorten yet.';
        hold();const lines=answer.split('\n').map(x=>x.trim()).filter(Boolean),first=lines[0].split(/(?<=[.!?]) (?=[A-Z])/)[0];
        return 'In short: '+(/:$/.test(first)&&lines[1]?first+' '+lines[1].replace(/^• /,''):first);
      }
      if(/^what (?:did i (?:just )?(?:ask|say)|was my (?:last )?question)(?: you)?$/.test(q)){hold();return last?'The last request I took up was “'+last.q+'”.':'I have not taken up a request from you in this conversation yet.';}
      if(/^(?:where were we|what were we (?:talking about|doing|saying))$/.test(q)){
        const t=topics.slice(-3).map(t=>'“'+t.q+'”');
        return t.length?'Lately you asked '+t.join(', then ')+'. Say “back to …” with a market and I read it again.':'We had not got onto a market yet in this conversation.';
      }
      if(/^(?:why|but why|why is that|how come|how do you know(?: that)?|where (?:does|did) that come from|what do you mean(?: by that)?|explain that|i don'?t (?:understand|get it))$/.test(q)){
        if(spoke&&spoke.turn===turn-1){spoke.turn=turn;return spoke.why;}
        if(fresh()&&BASIS[last.intent]){hold();return BASIS[last.intent];}
        return null;
      }
      const nth=/^(?:(?:and|what about|tell me (?:more )?about|show me|i mean(?:t)?|no[,.]?) )?(?:the )?(first|second|third|fourth|fifth|last|next to last|1st|2nd|3rd|4th|5th)(?: (?:one|line|trade|headline|item))?$/.exec(q);
      if(nth){
        const rows=answer.split('\n').map(x=>x.trim()).filter(x=>x.startsWith('• '));
        if(rows.length<2)return null;
        const at={first:0,'1st':0,second:1,'2nd':1,third:2,'3rd':2,fourth:3,'4th':3,fifth:4,'5th':4}[nth[1]]??rows.length-(nth[1]==='last'?1:2);
        if(!rows[at])return 'That list has only '+rows.length+' lines.';
        hold();const n=namedIn(rows[at]);if(n&&last)last.market=n.key;
        return 'From that list:\n'+rows[at]+(n?'\nAsk “levels for '+called(n.key)+'” for more on it.':'');
      }
      return null;
    }
    return {hear,did,reset,rewrite,reply};
  }

  // one conversation without a page, the way the chat panel uses it: what the desk would read or what words come back
  function conversation(deps={}){
    const talk=create(deps),desk=()=>deps.desk||root.AureumPetDesk,tasks=()=>deps.tasks||root.AureumPetTasks;
    let lastAnswer='',lastRead=null;
    return {talk,
      // answer: the words the desk or the host would show for this message, so that later follow-ups can read them
      say(raw,answer){
        talk.hear();
        const again=talk.rewrite(raw),q=again?.ask||raw;let out;
        if(again?.text)out={kind:'words',text:again.text};
        else{
          const steps=tasks()?.plan(q,lastRead),ask=!steps&&desk()?.parse(q,lastRead);
          if(steps){talk.did(q,'do');out={kind:'do',ask:q,steps,note:again?.note};}
          else if(ask){lastRead=ask;talk.did(q,'read',ask);out={kind:'read',ask:q,intent:ask,note:again?.note};}
          else{const text=talk.reply(raw,{lastAnswer});out=text?{kind:'words',text}:{kind:'other'};}
        }
        lastAnswer=answer??out.text??lastAnswer;return out;
      }
    };
  }
  const api=Object.freeze({create,conversation});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
