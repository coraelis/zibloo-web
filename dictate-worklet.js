// Zibloo – Mikrofon-Abgriff fürs Diktieren. Läuft im Audio-Thread und reicht die Aufnahme in Stücken
// von 20 ms (bei 16 kHz: 320 Werte) an die Oberfläche weiter; dort wird an Sprechpausen geschnitten.
class DictateTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(320); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf, [this.buf.buffer]); this.buf = new Float32Array(320); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('dictate-tap', DictateTap);
