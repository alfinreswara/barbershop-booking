import 'server-only';
import { getAdminClient } from './api-helpers';
import { ValidationError } from './validation';
import { logger } from './logger';

/**
 * Resolve the account that operates a barber.
 *
 * `/barber` locates the signed-in barber's row via `barbers.user_id`, so a
 * barber with no linked account has no reachable dashboard. Nothing in the app
 * used to write that column, which left the entire barber-facing side
 * unusable; admins set it here by email.
 *
 * Returns the `users.id` to store, or `null` when the caller passed an empty
 * string (an explicit unlink).
 */
export async function resolveBarberAccount(
  accountEmail: string,
  barberId?: string
): Promise<string | null> {
  const email = accountEmail.trim();
  if (!email) return null;

  const admin = getAdminClient();

  const { data: account, error } = await admin
    .from('users')
    .select('id, role, is_active')
    .ilike('email', email)
    .maybeSingle();

  if (error) {
    throw new ValidationError('Gagal mencari akun', { email: error.message }, 'DB_ERROR');
  }
  if (!account) {
    throw new ValidationError(
      'Akun dengan email tersebut belum terdaftar. Minta barber mendaftar dulu lewat halaman register.',
      { account_email: email },
      'ACCOUNT_NOT_FOUND'
    );
  }
  if (!account.is_active) {
    throw new ValidationError('Akun tersebut nonaktif', { account_email: email }, 'ACCOUNT_INACTIVE');
  }

  // One account per barber: a shared login would make /barber ambiguous and let
  // one barber act on another's bookings.
  const { data: taken } = await admin
    .from('barbers')
    .select('id, name')
    .eq('user_id', account.id)
    .maybeSingle();

  if (taken && taken.id !== barberId) {
    throw new ValidationError(
      `Akun tersebut sudah terhubung ke barber lain (${taken.name})`,
      { account_email: email },
      'ACCOUNT_ALREADY_LINKED'
    );
  }

  // Promote so the proxy lets them reach /barber. Admins keep their role —
  // demoting an admin who also cuts hair would lock them out of /admin.
  if (account.role === 'customer') {
    const { error: roleError } = await admin
      .from('users')
      .update({ role: 'barber' })
      .eq('id', account.id);

    if (roleError) {
      throw new ValidationError('Gagal mengubah role akun', { email: roleError.message }, 'DB_ERROR');
    }
    logger.info('Account promoted to barber', { user_id: account.id });
  }

  return account.id;
}

/**
 * Demote an account that is no longer linked to any barber, so an unlinked
 * person does not keep access to /barber.
 */
export async function demoteUnlinkedAccount(userId: string | null | undefined): Promise<void> {
  if (!userId) return;

  const admin = getAdminClient();

  const { data: stillLinked } = await admin
    .from('barbers')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (stillLinked) return;

  const { data: account } = await admin
    .from('users')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (account?.role !== 'barber') return;

  await admin.from('users').update({ role: 'customer' }).eq('id', userId);
  logger.info('Account demoted to customer after unlink', { user_id: userId });
}
