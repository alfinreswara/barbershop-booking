import { describe, expect, it } from 'vitest';
import { handleError } from '@/lib/error-handler';
import { ValidationError } from '@/lib/validation';

const read = async (res: Response) => ({
  status: res.status,
  body: (await res.json()) as {
    success: boolean;
    error: { code: string; message: string; details?: Record<string, unknown> };
  },
});

describe('handleError', () => {
  it('maps a ValidationError to 400 and keeps its details', async () => {
    const { status, body } = await read(
      handleError(new ValidationError('Nama wajib diisi', { full_name: 'required' }))
    );
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual({ full_name: 'required' });
  });

  it('preserves a caller-supplied code', async () => {
    const { status, body } = await read(
      handleError(new ValidationError('Akun tidak ada', {}, 'ACCOUNT_NOT_FOUND'))
    );
    expect(status).toBe(400);
    expect(body.error.code).toBe('ACCOUNT_NOT_FOUND');
  });

  it('maps an exclusion-constraint violation to 409, not 500', async () => {
    // 23P01 is what bookings_no_overlap raises when two customers race for the
    // same slot. Surfacing it as 500 would read as a server fault.
    const { status, body } = await read(handleError({ code: '23P01', message: 'conflict' }));
    expect(status).toBe(409);
    expect(body.error.code).toBe('SLOT_NOT_AVAILABLE');
  });

  it('maps a unique violation to 409 as well', async () => {
    const { status } = await read(handleError({ code: '23505', message: 'duplicate' }));
    expect(status).toBe(409);
  });

  it('falls back to 500 for an unexpected error', async () => {
    const { status, body } = await read(handleError(new Error('boom')));
    expect(status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
  });

  it('falls back to 500 for a thrown non-Error', async () => {
    const { status, body } = await read(handleError('just a string'));
    expect(status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
  });

  it('always reports success: false', async () => {
    const { body } = await read(handleError(new Error('boom')));
    expect(body.success).toBe(false);
  });
});
