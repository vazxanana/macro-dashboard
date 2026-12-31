/* Saturn's self-correction and failure recovery (batch 131), on top of saturn-talk.js: "not that one" (ask which, never guess),
   "silver, not gold", "do the same on h4" after a reading (say what has no timeframe instead of relabelling it), "why did that fail",
   "did you do it" and "try again". It remembers only the last request and how it ended, runs nothing itself and never repeats a command
   that may already have done something. A person at risk is handled by saturn-talk.js, which is asked first and left as it is.
   Pure, so it runs in tests without a page. */
(function(root){
  'use strict';
  const Base=root.AureumSaturnTalk||(typeof require==='function'?require('./saturn-talk.js'):null);
  if(!Base)return;
  const flat=s=>String(s||'').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/^(?:hey |ok |okay )?saturn[,:]? +/,'').replace(/[?!.… ]+$/,'').replace(/[,]? please$/,'');
  const FRAME='(1 ?m|5 ?m|15 ?m|30 ?m|1 ?h|4 ?h|m1|m5|m15|m30|h1|h4|d1|w1|daily|weekly|hourly)';
  const ON_FRAME=new RegExp('^(?:(?:no|and|ok|okay)[,.]? )?(?:(?:now )?(?:do )?(?:the )?same(?: thing)?(?: but)? |what about |how about |now |but |actually |i meant )?(?:(?:on|for) )?(?:the )?'+FRAME+'(?: chart| timeframe)?(?: instead| one| too)?$');
  const LEAD=/^(?:(?:no|and|ok|okay)[,.]? )?(?:(?:now )?(?:do )?(?:the )?same|what about|how about|now|but|actually|i meant|on|for|and)\b|(?: instead| chart| timeframe| too)$|^no[,.]? /;
  const REJECT=/^(?:(?:no|nah|sorry)[,.]? )*(?:not (?:that|this)(?: (?:one|market|timeframe|chart))?|(?:that'?s |that is )?(?:the )?wrong (?:one|market|timeframe|chart)|you (?:got|picked|chose|read) the wrong (?:one|market|timeframe|chart)|(?:i meant )?(?:the other|a different|another) (?:one|market|timeframe))$/;
  const WHY_FAILED=/^(?:(?:so|and|but) )?(?:why (?:did(?:n'?t)?|has|does) (?:that|it|this) (?:fail(?:ed)?|not (?:work|load)|work|load|break)|why (?:did (?:that|it) not (?:work|load))|what went wrong)$/;
  const DID_IT=/^(?:(?:so|and|but) )?(?:did (?:that|it) (?:work|go through|load|fail|happen)|did you (?:actually )?do (?:it|that)|is (?:it|that) done)$/;
  const RETRY=/^(?:(?:can you |could you |ok |okay )?(?:try (?:(?:that|it) )?(?:again|once more)|retry(?: (?:that|it))?|one more (?:try|go)|have another (?:try|go)))$/;
  const WHAT={price:'price',past:'price',levels:'levels',range:'daily range',why:'reason for the move',news:'calendar',heads:'headlines',gap:'distance'};

  function wrap(talk,deps={}){
    const desk=()=>deps.desk||root.AureumPetDesk;
    let turn=0,last=null,end=null,asked=0;
    const called=k=>{const n=desk()?.called?.(k)||k;return n.includes('/')?n:n.toLowerCase();};
    const market=s=>{const w=String(s).replace(/^(?:the )/,'').trim();return w&&w.split(' ').length<=2?desk()?.marketIn?.(w)||null:null;};
    const quote=q=>'“'+q+'”';
    // keeps the earlier request the one a following correction works on, across a reply of ours in words
    const keepLast=()=>{if(last){last.turn=turn;talk.did(last.q,last.kind,last.intent);}};

    function hear(){turn++;talk.hear();}
    function did(q,kind,intent){
      talk.did(q,kind,intent);
      if(!q||intent&&['say','calm','help'].includes(intent.intent))return;
      last={turn,q:String(q),kind,intent,name:intent?.intent||null,market:intent?.market||null};end=null;
    }
    // how the request just taken up ended. why: a sentence a person can read. q is given when it never reached did()
    function outcome(ok,why,q){
      const about=q||(last&&last.turn===turn?last.q:null);if(!about)return;
      const kind=q?'ask':last.kind;
      end={turn,q:String(about),ok:!!ok,why:String(why||'').replace(/\s+/g,' ').trim().slice(0,240),again:!ok&&kind!=='do'};
    }
    function support(raw){const care=talk.support(raw);if(care){last=null;end=null;asked=0;}return care;}
    function reset(){turn=0;last=null;end=null;asked=0;talk.reset();}

    // the markets a sentence names, one entry each, shortest wording first
    function spans(q){
      const w=String(q).toLowerCase().split(/\s+/),used=[],out=[];
      for(let size=1;size<=3;size++)for(let i=0;i+size<=w.length;i++){
        if(w.slice(i,i+size).some((x,j)=>used[i+j]))continue;
        const text=w.slice(i,i+size).join(' ').replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,''),key=text&&desk()?.marketIn?.(text);
        if(!key)continue;
        for(let j=0;j<size;j++)used[i+j]=true;
        out.push({key,text,at:i,end:i+size});
      }
      return out.sort((a,b)=>a.at-b.at).filter((x,i,all)=>!(i&&all[i-1].key===x.key&&all[i-1].end===x.at));
    }
    const CORRECTION=/^(?:(?:no|sorry)\b|i (?:meant|mean|said)\b|actually\b|not\b|make (?:that|it)\b|(?:and )?(?:now )?(?:do )?(?:the )?same\b)|\bnot (?:the )?\w+$/;
    const NOTE=/^(?:(?:please|can you) )*(?:remember|note|make a note|keep in mind|don'?t forget)\b/i;
    const which=text=>{const fresh=last&&last.turn===turn-1;if(fresh){keepLast();asked=turn;}return {text};};

    function markets(q){
      const lone=/^(?:no[,.]? )?not (.+)$/.exec(q),pair=/^(?:no[,.]? )?not (.+?)[,;] ?(?:but |i meant )?(.+)$/.exec(q),back=/^(?:no[,.]? )?(.+?)[,;]? not (.+)$/.exec(q);
      const fresh=last&&last.turn===turn-1;
      for(const [no,yes] of [pair&&[pair[1],pair[2]],back&&[back[2],back[1]]].filter(Boolean)){
        const a=market(no),b=market(yes);if(!a||!b||a===b)continue;
        const named=fresh?spans(last.q):[],hit=named.find(x=>x.key===a);
        if(!hit||named.some(x=>x.key===b)||last.kind==='do'&&(named.length>1||NOTE.test(last.q)))return which('I have changed nothing. Say the whole request again with '+called(b)+' in it.');
        if(named.length===1)return {pass:'no, i meant '+yes};
        const ask=last.q.toLowerCase().replace(hit.text,called(b));
        return {ask,note:'Read as “'+ask+'”.'};
      }
      // “not gold” on its own is never a request about gold
      if(lone&&market(lone[1]))return which('Not '+called(market(lone[1]))+': which market did you mean? I have changed nothing.');
      return null;
    }

    function recover(q,answer){
      const recent=end&&turn-end.turn<=1,fresh=last&&last.turn===turn-1;
      if(WHY_FAILED.test(q)||DID_IT.test(q)){
        if(!recent)return WHY_FAILED.test(q)?{text:'I have no failed request from just now in this conversation, so I can’t say why. Tell me what you were trying to do.'}:null;
        end.turn=turn;keepLast();
        if(end.ok)return {text:DID_IT.test(q)?quote(end.q)+' ran, and the reply under it is all I can confirm.':'I have no failure recorded for '+quote(end.q)+'. If something on the page looks wrong, tell me what you see.'};
        return {text:(DID_IT.test(q)?'No, not as far as I can confirm. ':'')+quote(end.q)+' did not finish'+(end.why?': '+end.why.replace(/[.]?$/,'.'):'. I was not given a reason.')
          +(end.again?' Say “try again” and I ask once more.':' Check the page before repeating it: part of it may already have happened.')};
      }
      if(RETRY.test(q)&&recent&&!end.ok){
        end.turn=turn;
        if(!end.again){keepLast();return {text:'I did not run '+quote(end.q)+' again: part of it may already have happened. Check the page, then say the whole request if you still want it.'};}
        return {ask:end.q,note:'Trying '+quote(end.q)+' again.'};
      }
      if(RETRY.test(q))return talk.rewrite('again',answer)||null;
      // the answer to our own “which one?”: a market or a timeframe on its own changes the earlier request
      if(asked===turn-1&&fresh&&market(q))return talk.rewrite('no, i meant '+q,answer)||undefined;
      const swap=markets(q);
      if(swap)return swap.pass?talk.rewrite(swap.pass,answer)||undefined:swap;
      if(!fresh)return undefined;
      if(CORRECTION.test(q)&&spans(q).length===1){
        // a note is kept as written; with two markets on the table it is not ours to pick which one changes
        if(last.kind==='do'&&NOTE.test(last.q))return which('That was a note, and I have not changed it or added another. Say the whole sentence again the way you want it.');
        const named=spans(last.q);
        if(named.length>1&&!named.some(x=>x.key===spans(q)[0].key))return which('Which should '+called(spans(q)[0].key)+' replace, '+named.map(x=>called(x.key)).join(' or ')+'? I have changed nothing. Say for example “'+called(spans(q)[0].key)+', not '+called(named[0].key)+'”.');
      }
      if(REJECT.test(q)){
        keepLast();asked=turn;
        return {text:'Which one did you mean? The last request I took up was '+quote(last.q)+', and I have changed nothing. Name the market or the timeframe, for example “silver” or “h4”.'};
      }
      const f=ON_FRAME.exec(q);
      if(f&&(LEAD.test(q)||asked===turn-1)){
        const frame=f[1];
        if(last.kind==='do')return talk.rewrite('do the same on '+frame,answer)||undefined;
        if(last.kind==='read'&&last.market&&!new RegExp('\\b'+FRAME+'\\b').test(last.q.toLowerCase().replace('daily range',''))){
          const name=called(last.market);keepLast();
          if(last.name==='trend')return {text:'That trend reading already covers the daily, 4-hour and 1-hour charts, so there is nothing separate to read for '+frame+'. To see the chart itself, say “open '+name+' '+frame+'”.'};
          if(WHAT[last.name])return {text:'What I read for '+name+' ('+WHAT[last.name]+') is not split by timeframe, so I have not changed it to '+frame+'. To see the '+frame+' chart, say “open '+name+' '+frame+'”.'};
        }
      }
      return undefined;
    }
    function rewrite(raw,answer){
      const out=recover(flat(raw),answer);
      return out===undefined?talk.rewrite(raw,answer):out;
    }
    return Object.freeze({hear,did,outcome,reset,rewrite,reply:talk.reply,support,needs:talk.needs,caring:talk.caring});
  }

  // the desk says in words that a figure could not be had: that answer is a failure, with its first sentence as the reason
  const unreadable=text=>/\bI (?:can’t|cannot|couldn’t|could not) (?:read|reach|load)\b/i.test(String(text||''));
  const api=Object.freeze({...Base,create:deps=>wrap(Base.create(deps),deps),wrap,unreadable});
  root.AureumSaturnTalk=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
