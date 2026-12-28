import { YT_PLAYING, type YouTubePlayerInstance } from './youtubeApi';

/** Common interface of the video player and the internal clock (songs without video). */
export interface PlaybackController {
  getTimeMs(): number;
  isPlaying(): boolean;
  play(): void;
  pause(): void;
  seekTo(timeMs: number): void;
  /** Total length in ms, or null when unknown. */
  getDurationMs(): number | null;
}

export type Now = () => number;

const defaultNow: Now = () => performance.now();

/**
 * The media time reported by players advances in steps; between two samples the time is
 * estimated from the wall clock so that highlights move smoothly.
 */
export function interpolateMediaTime(
  sampleMs: number,
  sampledAt: number,
  now: number,
  playing: boolean,
  rate = 1,
): number {
  return playing ? sampleMs + Math.max(0, now - sampledAt) * rate : sampleMs;
}

/** Clock used when the song has no video (demo, or before the admin adds the link). */
export class InternalClock implements PlaybackController {
  private positionMs = 0;
  private startedAt: number | null = null;

  constructor(
    private readonly durationMs: number | null,
    private readonly now: Now = defaultNow,
  ) {}

  getTimeMs(): number {
    const time =
      this.startedAt === null ? this.positionMs : this.positionMs + (this.now() - this.startedAt);
    if (this.durationMs !== null && time >= this.durationMs) {
      this.positionMs = this.durationMs;
      this.startedAt = null;
      return this.durationMs;
    }
    return time;
  }

  isPlaying(): boolean {
    this.getTimeMs();
    return this.startedAt !== null;
  }

  play(): void {
    if (this.startedAt !== null) {
      return;
    }
    if (this.durationMs !== null && this.positionMs >= this.durationMs) {
      this.positionMs = 0;
    }
    this.startedAt = this.now();
  }

  pause(): void {
    this.positionMs = this.getTimeMs();
    this.startedAt = null;
  }

  seekTo(timeMs: number): void {
    const limit = this.durationMs ?? Number.POSITIVE_INFINITY;
    this.positionMs = Math.min(Math.max(0, timeMs), limit);
    if (this.startedAt !== null) {
      this.startedAt = this.now();
    }
  }

  getDurationMs(): number | null {
    return this.durationMs;
  }
}

/** Wraps the YouTube player; the reported time is interpolated between samples. */
export class YouTubeController implements PlaybackController {
  private lastRawMs = -1;
  private sampledAt = 0;

  constructor(
    private readonly player: YouTubePlayerInstance,
    private readonly now: Now = defaultNow,
  ) {}

  getTimeMs(): number {
    const rawMs = (this.player.getCurrentTime() || 0) * 1000;
    const now = this.now();
    if (rawMs !== this.lastRawMs) {
      this.lastRawMs = rawMs;
      this.sampledAt = now;
    }
    // The estimate never runs more than one second ahead of the last report.
    const elapsed = Math.min(now - this.sampledAt, 1000);
    return interpolateMediaTime(rawMs, now - elapsed, now, this.isPlaying(), this.player.getPlaybackRate() || 1);
  }

  isPlaying(): boolean {
    return this.player.getPlayerState() === YT_PLAYING;
  }

  play(): void {
    this.player.playVideo();
  }

  pause(): void {
    this.player.pauseVideo();
  }

  seekTo(timeMs: number): void {
    this.player.seekTo(Math.max(0, timeMs) / 1000, true);
    this.lastRawMs = -1;
  }

  getDurationMs(): number | null {
    const seconds = this.player.getDuration();
    return seconds > 0 ? seconds * 1000 : null;
  }
}
