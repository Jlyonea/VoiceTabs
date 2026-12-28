// Collects microphone samples on the audio thread and posts overlapping frames to the main thread.
// Options: frameSize (samples per frame) and hopSize (samples between two frames).
class FrameCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const settings = (options && options.processorOptions) || {};
    this.frameSize = settings.frameSize || 2048;
    this.hopSize = settings.hopSize || 1024;
    this.buffer = new Float32Array(this.frameSize);
    this.writeIndex = 0;
    this.filled = 0;
    this.sinceLastFrame = 0;
  }

  process(inputs) {
    const input = inputs[0];
    const channel = input && input[0];
    if (!channel) {
      return true;
    }
    for (let i = 0; i < channel.length; i += 1) {
      this.buffer[this.writeIndex] = channel[i];
      this.writeIndex = (this.writeIndex + 1) % this.frameSize;
      if (this.filled < this.frameSize) {
        this.filled += 1;
      }
      this.sinceLastFrame += 1;
      if (this.filled === this.frameSize && this.sinceLastFrame >= this.hopSize) {
        this.sinceLastFrame = 0;
        const frame = new Float32Array(this.frameSize);
        const tail = this.frameSize - this.writeIndex;
        frame.set(this.buffer.subarray(this.writeIndex), 0);
        frame.set(this.buffer.subarray(0, this.writeIndex), tail);
        this.port.postMessage(frame, [frame.buffer]);
      }
    }
    return true;
  }
}

registerProcessor('frame-capture', FrameCaptureProcessor);
