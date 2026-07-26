import { describe, expect, it } from 'vitest';
import { parseISO, addMinutes, isBefore } from 'date-fns';
import { formatTimeOfDay } from '@/lib/db/availability';

/**
 * Regression cover for the bug where every barber returned zero available
 * slots on every date. The route built its ISO timestamp by appending `:00` to
 * the raw Postgres TIME, so `09:00:00` became `2026-07-29T09:00:00:00+07:00` —
 * an Invalid Date. The slot loop's guard was then false on the first
 * iteration and produced nothing, with no error anywhere.
 */
describe('formatTimeOfDay', () => {
  it('leaves a Postgres HH:MM:SS value alone', () => {
    expect(formatTimeOfDay('09:00:00')).toBe('09:00:00');
    expect(formatTimeOfDay('21:30:00')).toBe('21:30:00');
  });

  it('pads a form-submitted HH:MM up to HH:MM:SS', () => {
    expect(formatTimeOfDay('09:00')).toBe('09:00:00');
    expect(formatTimeOfDay('9:05')).toBe('09:05:00');
  });

  it('produces a value that yields a parseable ISO timestamp', () => {
    // The assertion that would have caught the original bug.
    for (const raw of ['09:00:00', '09:00', '21:00:00']) {
      const iso = `2026-07-29T${formatTimeOfDay(raw)}+07:00`;
      expect(Number.isNaN(parseISO(iso).getTime())).toBe(false);
    }
  });

  it('makes equal times compare equal, which raw column values do not', () => {
    // The route picks the later of the barber's start and the shop's opening
    // with a string comparison. Raw values for the same instant are not equal
    // — '09:00' sorts before '09:00:00' because it is a prefix — so the branch
    // taken depends on which format each row happens to hold.
    // Typed as string so this reads as a runtime comparison, not two literals
    // TypeScript can rule out at compile time.
    const short: string = '09:00';
    const long: string = '09:00:00';
    expect(short === long).toBe(false);
    expect(short < long).toBe(true);

    expect(formatTimeOfDay('09:00')).toBe(formatTimeOfDay('09:00:00'));
  });

  it('keeps ordering correct across mixed formats', () => {
    expect(formatTimeOfDay('10:00') > formatTimeOfDay('09:00:00')).toBe(true);
    expect(formatTimeOfDay('08:30') > formatTimeOfDay('09:00:00')).toBe(false);
  });
});

describe('slot loop guard', () => {
  const buildSlots = (start: string, end: string, duration: number) => {
    const slots: string[] = [];
    let current = parseISO(`2026-07-29T${formatTimeOfDay(start)}+07:00`);
    const limit = parseISO(`2026-07-29T${formatTimeOfDay(end)}+07:00`);
    while (!isBefore(limit, addMinutes(current, duration))) {
      slots.push(current.toISOString());
      current = addMinutes(current, 30);
    }
    return slots;
  };

  it('generates a slot every 30 minutes and stops before overrunning close', () => {
    const slots = buildSlots('09:00:00', '21:00:00', 45);
    // 09:00 through 20:00 inclusive: the last slot ends at 20:45, inside close.
    expect(slots).toHaveLength(23);
  });

  it('yields nothing when the service cannot fit the shift', () => {
    expect(buildSlots('09:00:00', '09:30:00', 45)).toHaveLength(0);
  });
});
