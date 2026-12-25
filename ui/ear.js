// The microphone as it is, for an app kin made (lend.js): the web view's own rate, in short pieces.
class Ear extends AudioWorkletProcessor {
  constructor() {
    super();
    this.out = new Float32Array(1024);
    this.n = 0;
  }

  process([input]) {
    const ch = input[0];
    if (!ch) return true;
    this.out.set(ch, this.n);
    this.n += ch.length;
    if (this.n === this.out.length) {
      this.port.postMessage(this.out, [this.out.buffer]);
      this.out = new Float32Array(1024);
      this.n = 0;
    }
    return true;
  }
}

registerProcessor("ear", Ear);
