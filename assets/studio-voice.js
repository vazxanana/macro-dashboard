/* Studio's noise removal (23 Dec 2026): a microphone goes in, the voice comes out. RNNoise in WebAssembly (assets/vendor/rnnoise), in the audio thread, on the
   speaker's own computer; no sound leaves it for this. It works on 10 ms at 48 kHz; the voice comes out 30 ms later (measured). Loaded only when a microphone is turned on. */
import createRNNWasmModuleSync from './vendor/rnnoise/rnnoise-sync.js';
const N = 480;
class StudioVoice extends AudioWorkletProcessor {
  constructor() {
    super(); this.m = createRNNWasmModuleSync(); this.st = this.m._rnnoise_create(); this.buf = this.m._malloc(N * 4); this.in = new Float32Array(N); this.out = new Float32Array(N); this.k = 0; this.on = true;
    this.port.onmessage = (e) => { if (e.data === 'end' && this.on) { this.on = false; this.m._rnnoise_destroy(this.st); this.m._free(this.buf); } };
  }
  process([input], [output]) {
    if (!this.on) return false; const x = input[0], y = output[0]; if (!y) return true;
    for (let i = 0; i < y.length; i++) {
      y[i] = this.out[this.k]; this.in[this.k] = x ? x[i] * 32768 : 0;
      if (++this.k === N) { this.k = 0; const h = this.m.HEAPF32, at = this.buf >> 2; h.set(this.in, at); this.m._rnnoise_process_frame(this.st, this.buf, this.buf); for (let j = 0; j < N; j++) this.out[j] = this.m.HEAPF32[at + j] / 32768; }
    }
    return true;
  }
}
registerProcessor('studio-voice', StudioVoice);
