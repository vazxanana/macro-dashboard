(function(root){
'use strict';
const MAX_BARS=32, MAX_QUOTES=512, MAX_LAG=32, MAX_DELAY_MS=15000;
function create(c){
  const {connection,code,sec,load,send,update,terminate}=c, now=c.now||Date.now;
  if(!connection||typeof code!=='string'||!code||code.length>65536||sec!==60)throw Error('Quote simulation supports 1-minute charts and Pine source up to 65,536 characters.');
  let phase='waiting',first=null,book=null,lastSeq=null,lastTime=null,beat=now(),anchor=null,history=null,busy=null,sequence=0,n=0,acked=0;
  const tape=[];
  const notice=(message,result)=>update({phase,message,result});
  function stop(message){if(phase==='paused')return;phase='paused';busy=null;terminate?.();notice(message);}
  function touch(s){if(s===connection&&phase!=='paused')beat=now();}
  function inspect(){if(phase!=='paused'&&(now()-beat>MAX_DELAY_MS||lastTime!==null&&now()/1000-lastTime>15||busy&&now()-busy.at>2500))stop('Paused: OANDA connection or local runner stopped responding. Start a new paper session.');}
  function disconnect(s,message){if(s===connection)stop(message||'Paused: OANDA stream disconnected. Start a new paper session.');}
  function pump(){
    if(phase==='paused'||!history||busy||n===acked)return;
    const bars=[...history,...tape.map(r=>({time:r.time,...r.rows.at(-1)}))].map(({time,open,high,low,close,volume})=>({time,open,high,low,close,volume}));
    busy={id:++sequence,count:n,at:now()};
    try{send({id:busy.id,code,sec,bars,updates:tape.map(g=>g.rows.map(x=>({...x}))),mintick:c.mintick,pointValue:c.pointValue});}
    catch(_){stop('Paused: local paper runner could not start.');}
  }
  function reply(data){
    if(phase==='paused'||!busy||data?.id!==busy.id)return;
    if(data.error){stop(String(data.error).slice(0,500));return;}
    acked=busy.count;busy=null;
    if(data.result)notice('Running on sampled OANDA mid-quotes. No broker orders.',data.result);
    pump();
  }
  function receive(s,q){
    if(s!==connection||phase==='paused')return;
    const at=now();
    if(!q||!Number.isSafeInteger(q.seq)||q.seq<1||typeof q.snapshot!=='boolean'||q.snapshot!==(q.seq===1)||
       typeof q.instrument!=='string'||!q.instrument||q.ok!==true||!Number.isFinite(q.t)||Math.abs(at/1000-q.t)>30||
       !Number.isFinite(q.b)||!Number.isFinite(q.a)||q.b<=0||q.a<q.b||
       (book!==null&&q.instrument!==book)||(lastSeq!==null&&q.seq!==lastSeq+1)||
       (lastTime!==null&&(q.t<=lastTime||q.t-lastTime>15))){
      stop('Paused: interrupted, stale or untradeable OANDA quotes. Start a new paper session.');return;
    }
    book=q.instrument;lastSeq=q.seq;lastTime=q.t;beat=at;
    if(q.snapshot)return;
    const key=Math.floor(q.t/sec)*sec, mid=q.b+(q.a-q.b)/2;
    if(first===null){first=key;notice('Waiting for the next observed OANDA candle.');return;}
    if(phase==='waiting'){
      if(key===first)return;
      if(key!==first+sec){stop('Paused: missing sampled interval.');return;}
      phase='loading';anchor=key;
      notice('Checking closed OANDA warm-up candles.');
      Promise.resolve().then(()=>load({instrument:book,before:anchor,limit:128})).then(raw=>{
        if(phase==='paused')return;
        if(raw?.src!=='OANDA'||raw.inst!==book||!Array.isArray(raw.bars))throw Error('missing OANDA candles');
        const rows=raw.bars.filter(b=>!b.live&&Number.isSafeInteger(b.time)&&b.time%sec===0&&b.time<anchor).slice(-128);
        if(rows.length<5||rows.at(-1).time!==anchor-sec||rows.some((b,i)=>i>0&&b.time<=rows[i-1].time||!['open','high','low','close'].every(k=>Number.isFinite(b[k])&&b[k]>0)||b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close)))throw Error('missing immediately preceding closed candle');
        history=rows.map(b=>({time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:0}));
        phase='running';pump();
      },()=>stop('Paused: closed OANDA warm-up candles unavailable.')).catch(()=>stop('Paused: closed OANDA warm-up candles unavailable or incomplete.'));
    }
    const prev=tape.at(-1);
    if(prev&&key!==prev.time&&key!==prev.time+sec){stop('Paused: missing sampled interval.');return;}
    if(n>=MAX_QUOTES||n-acked>=MAX_LAG||(tape.length===MAX_BARS&&key!==prev?.time)){
      stop('Paused: local paper session cap reached. Start a new paper session.');return;
    }
    if(!prev||prev.time!==key){
      if(prev)prev.rows.at(-1).confirmed=true;
      tape.push({time:key,rows:[{open:mid,high:mid,low:mid,close:mid,volume:0,confirmed:false}]});
    }else{
      const p=prev.rows.at(-1);
      prev.rows.push({open:p.open,high:Math.max(p.high,mid),low:Math.min(p.low,mid),close:mid,volume:0,confirmed:false});
    }
    n++;pump();
  }
  notice('Waiting for an observed OANDA candle boundary. Paper only.');
  return {receive,reply,stop,touch,disconnect,inspect};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create};else root.CPPinePaper={create};
})(globalThis);
