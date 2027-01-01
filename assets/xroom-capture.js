/* Downsample microphone frames to mono 16 kHz for the room WebSocket fallback. */
class RoomCapture extends AudioWorkletProcessor {
  constructor(){super();this.enabled=false;this.frame=new Int16Array(1280);this.index=0;this.phase=0;this.sum=0;this.n=0;this.port.onmessage=e=>{this.enabled=e.data===true;this.index=this.phase=this.n=this.sum=0}}
  process(inputs){
    const mono=inputs[0]?.[0];if(!mono||!this.enabled)return true;
    for(const value of mono){this.phase+=16000;this.sum+=value;this.n++;
      if(this.phase<sampleRate)continue;
      this.phase-=sampleRate;this.frame[this.index++]=Math.round(32767*Math.max(-1,Math.min(1,this.sum/this.n)));this.sum=this.n=0;
      if(this.index===this.frame.length){this.port.postMessage(this.frame.buffer,[this.frame.buffer]);this.frame=new Int16Array(1280);this.index=0}
    }
    return true;
  }
}
registerProcessor('xroom-capture',RoomCapture);
