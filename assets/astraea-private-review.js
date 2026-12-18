'use strict';
// An Astraea review is a bounded snapshot of simulated chart context, not a saved strategy or order.
(function(){
  const $=id=>document.getElementById(id);
  const writer=$('privateReviewSend'),viewer=$('privateReviewView');
  if(!writer||!viewer)return;
  const form=$('privateReviewForm'),recipient=$('privateReviewRecipient'),subject=$('privateReviewTitle'),note=$('privateReviewNote');
  const confirm=$('privateReviewConfirm'),preview=$('privateReviewPreviewSlot'),status=$('privateReviewStatus');
  const frame=$('privateReviewFrameSlot'),viewStatus=$('privateReviewViewStatus');
  let active=null,pending=false,viewRequest=null;
  function show(dialog){if(!dialog.open)dialog.showModal();}
  // Create the isolated frame only when there is validated content to render.
  // Empty slots must not create sandboxed documents while loading the tester.
  function showChart(slot,id,title,html){
    const iframe=document.createElement('iframe');
    iframe.id=id;iframe.title=title;iframe.setAttribute('sandbox','');iframe.referrerPolicy='no-referrer';
    iframe.srcdoc=html;
    slot.replaceChildren(iframe);
  }
  function options(method='GET'){
    return {method,cache:'no-store',credentials:'same-origin',referrerPolicy:'same-origin',headers:{Accept:'application/json'}};
  }
  function suppressCopy(e){ if(e.persisted){viewer.close();writer.close();} }
  window.addEventListener('pagehide',()=>{
    if(viewRequest)viewRequest.abort();
    frame.replaceChildren(); preview.replaceChildren();active=null;
    if(!pending)writer.close();
  });
  window.addEventListener('pageshow',suppressCopy);
  writer.addEventListener('cancel',e=>{if(pending)e.preventDefault();});
  $('privateReviewCancel').addEventListener('click',()=>writer.close());
  writer.addEventListener('close',()=>{active=null;preview.replaceChildren();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!active||pending)return;
    const target=recipient.value.trim();
    if(!target||!subject.value.trim()){status.textContent='Enter the exact username and a title.';return;}
    if(!active.fresh()){status.textContent='The run or setup changed. Close this and prepare a new review.';return;}
    pending=true;confirm.disabled=true;$('privateReviewCancel').disabled=true;status.textContent='Sending to '+target+' only…';
    try{
      const opt=options('POST');
      opt.headers['Content-Type']='application/json';
      opt.body=JSON.stringify({recipient:target,title:subject.value.trim(),body:note.value.trim(),replay:active.snapshot});
      const result=await fetch('/api/notify',opt);
      const j=await result.json().catch(()=>({}));
      if(result.ok&&j.ok===true&&j.item?.id){
        active=null;confirm.hidden=true;preview.replaceChildren();$('privateReviewCancel').textContent='Done';
        status.textContent='Private review sent to '+target+'. No email or broadcast was sent.';
      }else if(result.status>=500||result.ok){
        status.textContent='Delivery could not be confirmed. Check before sending again.';
        confirm.hidden=true;
      }else{
        status.textContent=result.status===403||result.status===401?'Sign in again as the desk owner. Nothing was sent.':(typeof j.error==='string'?j.error:'The review was not sent.');
      }
    }catch{status.textContent='Delivery could not be confirmed. Check before sending again.';confirm.hidden=true;}
    finally{pending=false;confirm.disabled=false;$('privateReviewCancel').disabled=false;}
  });
  function clearIncoming(){
    if(viewRequest)viewRequest.abort();
    viewRequest=null;frame.replaceChildren();viewStatus.textContent='';
  }
  $('privateReviewViewClose').addEventListener('click',()=>{clearIncoming();viewer.close();});
  viewer.addEventListener('cancel',clearIncoming);
  viewer.addEventListener('close',clearIncoming);
  async function showIncoming(me){
    const params=new URLSearchParams(location.search);
    if(!params.has('replay'))return;
    const values=params.getAll('replay');
    const id=values.length===1?values[0]:'';
    show(viewer);viewStatus.textContent='Loading private chart…';
    if(!/^[a-z0-9_-]{12,64}$/i.test(id)||!me?.account){
      viewStatus.textContent='This chart is unavailable. Sign in with the account it was sent to and reopen the notification.';
      return;
    }
    const ctl=new AbortController();viewRequest=ctl;const opt=options();opt.signal=ctl.signal;
    try{
      const r=await fetch('/api/notify?replay='+encodeURIComponent(id),opt);
      if(!r.ok)throw Error();
      const j=await r.json();
      const file=window.AstraeaReplayExport.preview(j.replay);
      if(viewRequest!==ctl||ctl.signal.aborted||!viewer.open)return;
      showChart(frame,'privateReviewFrame','Shared candle and fill chart',file.html);
      const ends=typeof j.expiresAt==='string'||typeof j.expiresAt==='number'?new Date(j.expiresAt):null;
      viewStatus.textContent=file.tradeCount+' closed simulated '+(file.tradeCount===1?'trade':'trades')+'.'+
        (ends&&!Number.isNaN(+ends)?' Available until '+ends.toISOString().replace('T',' ').slice(0,16)+' UTC.':'');
    }catch{
      if(viewRequest===ctl&&!ctl.signal.aborted&&viewer.open)viewStatus.textContent='This private chart is unavailable for this account, or it has expired.';
    }
  }
  function prepare(run,fresh){
    if(pending)return;
    active=null; form.reset();confirm.hidden=true;preview.replaceChildren();
    $('privateReviewCancel').textContent='Close';status.textContent='Preparing a local preview…';show(writer);
    try{
      if(!run||typeof fresh!=='function'||!fresh())throw Error('Run the backtest with the current settings first.');
      const snapshot=window.AstraeaReplayExport.capture(run), file=window.AstraeaReplayExport.preview(snapshot);
      active=Object.freeze({snapshot,fresh});showChart(preview,'privateReviewPreview','Local preview of chart data to be shared',file.html);confirm.hidden=false;
      status.textContent=file.tradeCount+' closed simulated '+(file.tradeCount===1?'trade':'trades')+' ready to preview. Nothing has been sent.';
      recipient.focus();
    }catch(e){status.textContent=e.message||'This run could not be prepared.';}
  }
  window.AstraeaPrivateReview=Object.freeze({prepare,showIncoming});
})();
