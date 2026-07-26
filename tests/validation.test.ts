import { describe, expect, it } from 'vitest';
import {
  barberScheduleSchema,
  createBarberSchema,
  updateProfileSchema,
  createBookingSchema,
} from '@/lib/validation';

describe('barberScheduleSchema', () => {
  it('accepts the HH:MM a form submits', () => {
    const parsed = barberScheduleSchema.safeParse({
      day_of_week: 3,
      start_time: '09:00',
      end_time: '21:00',
      is_working: true,
    });
    expect(parsed.success).toBe(true);
  });

  it('accepts the HH:MM:SS Postgres returns, so a loaded schedule can be saved back', () => {
    const parsed = barberScheduleSchema.safeParse({
      day_of_week: 3,
      start_time: '09:00:00',
      end_time: '21:00:00',
      is_working: true,
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects a day outside 0-6', () => {
    expect(
      barberScheduleSchema.safeParse({
        day_of_week: 7,
        start_time: '09:00',
        end_time: '21:00',
        is_working: true,
      }).success
    ).toBe(false);
  });
});

describe('createBarberSchema', () => {
  it('accepts an account email for linking', () => {
    const parsed = createBarberSchema.safeParse({
      name: 'Budi',
      account_email: 'budi@example.com',
    });
    expect(parsed.success).toBe(true);
  });

  it('accepts an empty account email, which means unlink', () => {
    expect(createBarberSchema.safeParse({ name: 'Budi', account_email: '' }).success).toBe(true);
  });

  it('rejects a malformed account email', () => {
    expect(createBarberSchema.safeParse({ name: 'Budi', account_email: 'nope' }).success).toBe(
      false
    );
  });

  it('accepts a photo URL and rejects a non-URL', () => {
    expect(
      createBarberSchema.safeParse({ name: 'Budi', photo_url: 'https://x.test/a.jpg' }).success
    ).toBe(true);
    expect(createBarberSchema.safeParse({ name: 'Budi', photo_url: 'not-a-url' }).success).toBe(
      false
    );
  });
});

describe('updateProfileSchema', () => {
  it('strips privileged fields instead of passing them through', () => {
    // The endpoint builds its update field by field, but the schema is the
    // first line of defence: role must never survive parsing.
    const parsed = updateProfileSchema.parse({
      full_name: 'Budi',
      phone: '081234567890',
      role: 'admin',
      is_active: true,
    } as Record<string, unknown>);

    expect(parsed).not.toHaveProperty('role');
    expect(parsed).not.toHaveProperty('is_active');
  });

  it('requires a non-empty name', () => {
    expect(updateProfileSchema.safeParse({ full_name: '' }).success).toBe(false);
  });

  it('rejects a phone number containing markup', () => {
    expect(
      updateProfileSchema.safeParse({ full_name: 'Budi', phone: '<script>alert(1)</script>' })
        .success
    ).toBe(false);
  });

  it('accepts common Indonesian phone formats', () => {
    for (const phone of ['081234567890', '+62 812-3456-7890', '(021) 555 1234']) {
      expect(updateProfileSchema.safeParse({ full_name: 'Budi', phone }).success).toBe(true);
    }
  });
});

describe('createBookingSchema', () => {
  it('accepts ISO timestamps with and without an offset', () => {
    for (const start of ['2026-07-29T15:00:00+07:00', '2026-07-29T08:00:00Z']) {
      expect(
        createBookingSchema.safeParse({
          barber_id: 'b1',
          service_ids: ['s1'],
          start_time: start,
        }).success
      ).toBe(true);
    }
  });

  it('rejects an unparseable start time', () => {
    expect(
      createBookingSchema.safeParse({
        barber_id: 'b1',
        service_ids: ['s1'],
        start_time: 'besok pagi',
      }).success
    ).toBe(false);
  });

  it('requires at least one service', () => {
    expect(
      createBookingSchema.safeParse({
        barber_id: 'b1',
        service_ids: [],
        start_time: '2026-07-29T15:00:00+07:00',
      }).success
    ).toBe(false);
  });
});
