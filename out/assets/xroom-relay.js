window.XRoomRelay=(()=>{
 let ctx,source,capture,stream,loaded=false;const clocks=new Map();
 function unlock(){ctx||=new AudioContext();ctx.resume().catch(()=>{})}
 function close(){source?.disconnect();capture?.disconnect();source=capture=stream=null;clocks.clear()}
 async function start(s,output){close();stream=s;unlock();
   if(!loaded){await ctx.audioWorklet.addModule('/assets/xroom-capture.js');loaded=true}
   if(stream!==s)return;
   source=ctx.createMediaStreamSource(s);capture=new AudioWorkletNode(ctx,'xroom-capture',{numberOfOutputs:0});source.connect(capture);
   capture.port.onmessage=e=>output(()=>btoa(String.fromCharCode(...new Uint8Array(e.data))));
 }
 function play(id,frame){if(ctx?.state!=='running'||frame.length!==3416)return;
   const arr=new Int16Array(Uint8Array.from(atob(frame),v=>v.charCodeAt(0)).buffer);if(arr.length!==1280)return;
   const buf=ctx.createBuffer(1,1280,16000),samples=buf.getChannelData(0);
   for(let i=0;i<1280;i++)samples[i]=arr[i]/32768;
   const now=ctx.currentTime,prev=clocks.get(id)||0,at=Math.max(now+.015,prev>now+.35?0:prev);
   const player=ctx.createBufferSource();player.buffer=buf;player.connect(ctx.destination);player.start(at);player.onended=()=>player.disconnect();clocks.set(id,at+buf.duration);
   return true;
 }
 return {unlock,start,close,play,enable(on){capture?.port.postMessage(on)}};
})();
