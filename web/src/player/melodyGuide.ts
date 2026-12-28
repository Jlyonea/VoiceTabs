import type { MelodyNote } from '../domain/melody';
import { midiToFrequency } from '../domain/notes';
import type { InternalClock, PlaybackController } from './clock';

const GUIDE_VOLUME = 0.12;
const FADE_SECONDS = 0.02;

/**
 * Songs without video: the internal clock drives the sheet and a simple synthesizer plays the
 * melody as a guide, so the demo and the tuning trainer can be used without YouTube.
 */
export class MelodyGuideController implements PlaybackController {
  private context: AudioContext | null = null;
  private oscillators: OscillatorNode[] = [];

  constructor(
    private readonly clock: InternalClock,
    private readonly melody: readonly MelodyNote[],
  ) {}

  getTimeMs(): number {
    return this.clock.getTimeMs();
  }

  isPlaying(): boolean {
    return this.clock.isPlaying();
  }

  play(): void {
    if (this.clock.isPlaying()) {
      return;
    }
    this.clock.play();
    this.schedule();
  }

  pause(): void {
    this.clock.pause();
    this.silence();
  }

  seekTo(timeMs: number): void {
    this.clock.seekTo(timeMs);
    if (this.clock.isPlaying()) {
      this.silence();
      this.schedule();
    }
  }

  getDurationMs(): number | null {
    return this.clock.getDurationMs();
  }

  dispose(): void {
    this.clock.pause();
    this.silence();
    void this.context?.close();
    this.context = null;
  }

  private schedule(): void {
    if (typeof AudioContext === 'undefined') {
      return;
    }
    this.context ??= new AudioContext();
    const context = this.context;
    void context.resume();
    const fromMs = this.clock.getTimeMs();
    const base = context.currentTime + 0.05;
    for (const note of this.melody) {
      const endMs = note.startMs + note.durationMs;
      if (endMs <= fromMs) {
        continue;
      }
      const start = base + Math.max(0, note.startMs - fromMs) / 1000;
      const end = base + (endMs - fromMs) / 1000;
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = midiToFrequency(note.midi);
      const gain = context.createGain();
      const fade = Math.min(FADE_SECONDS, (end - start) / 3);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(GUIDE_VOLUME, start + fade);
      gain.gain.setValueAtTime(GUIDE_VOLUME, end - fade);
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.01);
      this.oscillators.push(oscillator);
    }
  }

  private silence(): void {
    for (const oscillator of this.oscillators) {
      try {
        oscillator.stop();
      } catch {
        // Already stopped.
      }
      oscillator.disconnect();
    }
    this.oscillators = [];
  }
}
