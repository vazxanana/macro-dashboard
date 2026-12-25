/* The pet's ear (25 Dec 2026): the microphone brought to 16 kHz mono, handed over in frames of 20 ms with their loudness. It decides nothing and keeps nothing. */
class PetEar extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.out = new Int16Array(320); this.k = 0; this.pow = 0; }
  process(inputs) {
    const a = inputs[0] && inputs[0][0]; if (!a) return true;
    for (let i = 0; i < a.length; i++) {
      this.sum += a[i]; this.n++; this.pos++; if (this.pos < this.step) continue; this.pos -= this.step;
      const v = Math.max(-1, Math.min(1, this.sum / this.n)); this.sum = 0; this.n = 0; this.pow += v * v; this.out[this.k++] = Math.round(v * 32767);
      if (this.k === 320) { const b = this.out.slice(); this.port.postMessage({ pcm: b, rms: Math.sqrt(this.pow / 320) }, [b.buffer]); this.k = 0; this.pow = 0; }
    }
    return true;
  }
}
registerProcessor('pet-ear', PetEar);
