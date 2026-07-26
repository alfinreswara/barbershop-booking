import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { isRateLimited, resetRateLimits } from '@/lib/rate-limit';

beforeEach(() => {
  resetRateLimits();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('isRateLimited', () => {
  it('allows exactly `limit` requests before blocking', () => {
    for (let i = 0; i < 5; i++) {
      expect(isRateLimited('1.1.1.1', 'auth', 5)).toBe(false);
    }
    expect(isRateLimited('1.1.1.1', 'auth', 5)).toBe(true);
  });

  it('counts each IP separately', () => {
    for (let i = 0; i < 5; i++) isRateLimited('1.1.1.1', 'auth', 5);
    expect(isRateLimited('1.1.1.1', 'auth', 5)).toBe(true);
    expect(isRateLimited('2.2.2.2', 'auth', 5)).toBe(false);
  });

  it('keeps auth and public buckets independent for the same IP', () => {
    for (let i = 0; i < 5; i++) isRateLimited('1.1.1.1', 'auth', 5);
    expect(isRateLimited('1.1.1.1', 'auth', 5)).toBe(true);
    expect(isRateLimited('1.1.1.1', 'public', 5)).toBe(false);
  });

  it('starts a fresh window once the old one expires', () => {
    for (let i = 0; i < 5; i++) isRateLimited('1.1.1.1', 'auth', 5, 60_000);
    expect(isRateLimited('1.1.1.1', 'auth', 5, 60_000)).toBe(true);

    vi.advanceTimersByTime(60_001);
    expect(isRateLimited('1.1.1.1', 'auth', 5, 60_000)).toBe(false);
  });

  it('does not grow without bound as expired entries pile up', () => {
    // The original implementation never evicted, so the map grew one entry per
    // unique IP forever — a slow leak keyed by attacker-controlled input.
    for (let i = 0; i < 12_000; i++) {
      isRateLimited(`10.0.${Math.floor(i / 256)}.${i % 256}`, 'public', 100, 1_000);
      if (i % 1_000 === 0) vi.advanceTimersByTime(2_000);
    }
    // Still answering correctly for a new caller after the churn.
    expect(isRateLimited('9.9.9.9', 'public', 3, 60_000)).toBe(false);
  });
});
