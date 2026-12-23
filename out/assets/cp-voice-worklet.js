/* The live room's microphone (23 Dec 2026): mono sound brought to 16 kHz and packed as 8-bit mu-law, 100 ms a frame; a quiet frame is not sent. */
class CPVoice extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.out = new Uint8Array(1600); this.k = 0; this.peak = 0; this.hang = 0; }
  static mu(v) { const s = v < 0 ? 0x80 : 0, x = Math.min(32635, Math.abs(v) * 32767) + 132; let e = 7; for (let m = 0x4000; e > 0 && !(x & m); m >>= 1) e--; return ~(s | (e << 4) | ((x >> (e + 3)) & 15)) & 255; }
  process(inputs) {
    const a = inputs[0] && inputs[0][0]; if (!a) return true;
    for (let i = 0; i < a.length; i++) { this.sum += a[i]; this.n++; this.pos++; if (this.pos < this.step) continue; this.pos -= this.step; const v = this.sum / this.n; this.sum = 0; this.n = 0; this.peak = Math.max(this.peak, Math.abs(v)); this.out[this.k++] = CPVoice.mu(v);
      if (this.k === 1600) { if (this.peak > 0.012) this.hang = 5; if (this.hang > 0) { this.hang--; const b = this.out.slice().buffer; this.port.postMessage(b, [b]); } this.k = 0; this.peak = 0; } }
    return true;
  }
}
registerProcessor('cp-voice', CPVoice);
