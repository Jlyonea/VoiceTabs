import { describe, expect, it } from 'vitest';
import { InternalClock, interpolateMediaTime } from './clock';

function fakeNow(start = 0) {
  let value = start;
  return {
    now: () => value,
    advance: (ms: number) => {
      value += ms;
    },
  };
}

describe('interpolateMediaTime', () => {
  it('advances only while playing', () => {
    expect(interpolateMediaTime(1000, 500, 750, true)).toBe(1250);
    expect(interpolateMediaTime(1000, 500, 750, false)).toBe(1000);
    expect(interpolateMediaTime(1000, 500, 750, true, 2)).toBe(1500);
  });
});

describe('InternalClock', () => {
  it('plays, pauses and resumes', () => {
    const time = fakeNow(100);
    const clock = new InternalClock(10000, time.now);
    expect(clock.isPlaying()).toBe(false);
    clock.play();
    time.advance(1500);
    expect(clock.getTimeMs()).toBe(1500);
    clock.pause();
    time.advance(5000);
    expect(clock.getTimeMs()).toBe(1500);
    clock.play();
    time.advance(500);
    expect(clock.getTimeMs()).toBe(2000);
  });

  it('seeks while playing', () => {
    const time = fakeNow();
    const clock = new InternalClock(10000, time.now);
    clock.play();
    time.advance(1000);
    clock.seekTo(4000);
    time.advance(250);
    expect(clock.getTimeMs()).toBe(4250);
    clock.seekTo(-50);
    expect(clock.getTimeMs()).toBe(0);
  });

  it('stops at the end and restarts from zero', () => {
    const time = fakeNow();
    const clock = new InternalClock(3000, time.now);
    clock.play();
    time.advance(5000);
    expect(clock.getTimeMs()).toBe(3000);
    expect(clock.isPlaying()).toBe(false);
    clock.play();
    time.advance(100);
    expect(clock.getTimeMs()).toBe(100);
  });
});
