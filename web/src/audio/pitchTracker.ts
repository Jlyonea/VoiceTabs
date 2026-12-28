import { PitchDetector } from 'pitchy';
import { rootMeanSquare } from '../domain/notes';
import { createPitchFrame, type PitchFrame } from './pitchAnalysis';

export const FRAME_SIZE = 2048;
export const HOP_SIZE = 1024;
const WORKLET_URL = '/worklets/frame-capture.js';

export type FrameListener = (frame: PitchFrame) => void;

/** Translates browser errors into messages for the user. */
export function microphoneErrorMessage(reason: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'O microfone só funciona em conexão segura (https ou localhost).';
  }
  const name = reason instanceof DOMException || reason instanceof Error ? reason.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Permissão do microfone negada. Libere o acesso nas configurações do navegador e tente de novo.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhum microfone encontrado.';
    case 'NotReadableError':
      return 'O microfone está em uso por outro aplicativo.';
    default:
      return reason instanceof Error ? reason.message : 'Não foi possível acessar o microfone.';
  }
}

/**
 * Microphone pitch tracker: an AudioWorklet captures overlapping frames and pitchy (McLeod method)
 * estimates the frequency on the main thread. Browser voice processing is disabled because it distorts pitch.
 */
export class PitchTracker {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private readonly detector = PitchDetector.forFloat32Array(FRAME_SIZE);

  constructor(private readonly listener: FrameListener) {}

  get running(): boolean {
    return this.context !== null;
  }

  async start(): Promise<void> {
    if (this.context) {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Este navegador não permite acesso ao microfone.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const context = new AudioContext();
    try {
      await context.audioWorklet.addModule(WORKLET_URL);
      const source = context.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(context, 'frame-capture', {
        processorOptions: { frameSize: FRAME_SIZE, hopSize: HOP_SIZE },
      });
      const silent = context.createGain();
      silent.gain.value = 0;
      source.connect(node);
      // Some browsers only run a worklet that reaches the destination; the zero gain keeps it silent.
      node.connect(silent);
      silent.connect(context.destination);

      const durationMs = (HOP_SIZE / context.sampleRate) * 1000;
      const sampleRate = context.sampleRate;
      node.port.onmessage = (event: MessageEvent<Float32Array>) => {
        const samples = event.data;
        const [frequency, clarity] = this.detector.findPitch(samples, sampleRate);
        this.listener(createPitchFrame(frequency, clarity, rootMeanSquare(samples), durationMs));
      };
      if (context.state === 'suspended') {
        await context.resume();
      }
      this.context = context;
      this.stream = stream;
      this.node = node;
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      void context.close();
      throw error;
    }
  }

  stop(): void {
    if (this.node) {
      this.node.port.onmessage = null;
      this.node.disconnect();
    }
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.context?.close();
    this.node = null;
    this.stream = null;
    this.context = null;
  }
}
