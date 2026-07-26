import { describe, expect, it, vi, beforeEach } from 'vitest';

/**
 * Regression cover for the hole where POST /api/bookings accepted 03:00 on a
 * Sunday the shop was closed. Every case here is a request that the endpoint
 * used to answer 201 to.
 *
 * The Supabase client is stubbed so these stay pure: the logic under test is
 * the comparison of wall-clock windows, not PostgREST.
 */

type Row = Record<string, unknown> | null;

const tables: {
  shop_settings: Row;
  barber_schedules: Row;
  barber_time_off: Row;
} = {
  shop_settings: null,
  barber_schedules: null,
  barber_time_off: null,
};

vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: () => ({
    from(table: keyof typeof tables) {
      // Every call chain in checkBookingWindow ends in .limit().maybeSingle()
      // or .eq()...maybeSingle(), so one thenable covers all of them.
      const result = Promise.resolve({ data: tables[table], error: null });
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        limit: () => chain,
        maybeSingle: () => result,
      };
      return chain;
    },
  }),
}));

const { checkBookingWindow, timeToMinutes } = await import('@/lib/db/availability');

/** Shop open 09:00–21:00 every day except Sunday. */
const OPEN_ALL_WEEK = {
  sun_is_open: false, sun_open: '09:00:00', sun_close: '22:00:00',
  mon_is_open: true, mon_open: '09:00:00', mon_close: '21:00:00',
  tue_is_open: true, tue_open: '09:00:00', tue_close: '21:00:00',
  wed_is_open: true, wed_open: '09:00:00', wed_close: '21:00:00',
  thu_is_open: true, thu_open: '09:00:00', thu_close: '21:00:00',
  fri_is_open: true, fri_open: '09:00:00', fri_close: '21:00:00',
  sat_is_open: true, sat_open: '09:00:00', sat_close: '22:00:00',
};

const WORKING_9_TO_21 = { start_time: '09:00:00', end_time: '21:00:00', is_working: true };

/** WIB wall-clock helper — the shop's timezone. */
const wib = (iso: string) => new Date(`${iso}+07:00`);

const window45 = (startIso: string) => ({
  barberId: 'barber-1',
  start: wib(startIso),
  end: new Date(wib(startIso).getTime() + 45 * 60_000),
});

beforeEach(() => {
  tables.shop_settings = { ...OPEN_ALL_WEEK, buffer_time_min: 10 };
  tables.barber_schedules = { ...WORKING_9_TO_21 };
  tables.barber_time_off = null;
});

describe('timeToMinutes', () => {
  it('reads both the HH:MM:SS Postgres returns and the HH:MM a form submits', () => {
    expect(timeToMinutes('09:00:00')).toBe(540);
    expect(timeToMinutes('09:00')).toBe(540);
    expect(timeToMinutes('21:30:00')).toBe(1290);
    expect(timeToMinutes('00:00:00')).toBe(0);
  });
});

describe('checkBookingWindow', () => {
  it('accepts a midday slot on an open day', async () => {
    // 2026-07-29 is a Wednesday.
    await expect(checkBookingWindow(window45('2026-07-29T15:00:00'))).resolves.toEqual({
      available: true,
    });
  });

  it('rejects 03:00 on a Sunday — the exact request that used to return 201', async () => {
    // 2026-08-02 is a Sunday.
    const result = await checkBookingWindow(window45('2026-08-02T03:00:00'));
    expect(result).toMatchObject({ available: false, code: 'SHOP_CLOSED' });
  });

  it('rejects any time on a closed day, not just out-of-hours ones', async () => {
    const result = await checkBookingWindow(window45('2026-08-02T10:00:00'));
    expect(result).toMatchObject({ available: false, code: 'SHOP_CLOSED' });
  });

  it('rejects a start before opening time', async () => {
    const result = await checkBookingWindow(window45('2026-07-29T07:00:00'));
    expect(result).toMatchObject({ available: false, code: 'OUTSIDE_SHOP_HOURS' });
  });

  it('rejects a window that starts in hours but ends after closing', async () => {
    // 20:45 + 45min = 21:30, past the 21:00 close.
    const result = await checkBookingWindow(window45('2026-07-29T20:45:00'));
    expect(result).toMatchObject({ available: false, code: 'OUTSIDE_SHOP_HOURS' });
  });

  it('accepts a window ending exactly at closing time', async () => {
    // 20:15 + 45min = 21:00 exactly.
    await expect(checkBookingWindow(window45('2026-07-29T20:15:00'))).resolves.toEqual({
      available: true,
    });
  });

  it('rejects a window running past midnight instead of wrapping into the next day', async () => {
    tables.shop_settings = { ...OPEN_ALL_WEEK, wed_close: '23:59:00' };
    const start = wib('2026-07-29T23:30:00');
    const result = await checkBookingWindow({
      barberId: 'barber-1',
      start,
      end: new Date(start.getTime() + 90 * 60_000), // 01:00 the next day
    });
    expect(result).toMatchObject({ available: false, code: 'OUTSIDE_SHOP_HOURS' });
  });

  it('rejects a day the barber has no schedule row for', async () => {
    tables.barber_schedules = null;
    const result = await checkBookingWindow(window45('2026-07-29T15:00:00'));
    expect(result).toMatchObject({ available: false, code: 'BARBER_NOT_WORKING' });
  });

  it('rejects a day the barber is marked not working', async () => {
    tables.barber_schedules = { ...WORKING_9_TO_21, is_working: false };
    const result = await checkBookingWindow(window45('2026-07-29T15:00:00'));
    expect(result).toMatchObject({ available: false, code: 'BARBER_NOT_WORKING' });
  });

  it('rejects a slot inside shop hours but outside the barber shift', async () => {
    tables.barber_schedules = { start_time: '09:00:00', end_time: '14:00:00', is_working: true };
    const result = await checkBookingWindow(window45('2026-07-29T15:00:00'));
    expect(result).toMatchObject({ available: false, code: 'OUTSIDE_BARBER_HOURS' });
  });

  it('rejects a date the barber has time off', async () => {
    tables.barber_time_off = { id: 'off-1' };
    const result = await checkBookingWindow(window45('2026-07-29T15:00:00'));
    expect(result).toMatchObject({ available: false, code: 'BARBER_TIME_OFF' });
  });

  it('compares against WIB, not UTC', async () => {
    // 2026-07-29T22:00Z is 05:00 Thursday in WIB — before opening. Reading the
    // instant as UTC would see 22:00 Wednesday and reject for the wrong reason,
    // or with a shifted weekday pick the wrong day's hours entirely.
    const start = new Date('2026-07-29T22:00:00Z');
    const result = await checkBookingWindow({
      barberId: 'barber-1',
      start,
      end: new Date(start.getTime() + 45 * 60_000),
    });
    expect(result).toMatchObject({ available: false, code: 'OUTSIDE_SHOP_HOURS' });
  });

  it('still checks the barber when shop settings are missing', async () => {
    tables.shop_settings = null;
    tables.barber_schedules = null;
    const result = await checkBookingWindow(window45('2026-07-29T15:00:00'));
    expect(result).toMatchObject({ available: false, code: 'BARBER_NOT_WORKING' });
  });
});
