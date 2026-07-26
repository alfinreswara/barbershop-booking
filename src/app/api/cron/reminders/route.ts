import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, getAdminClient, handleError } from '@/lib/api-helpers';
import { notifyRecipient, reminderMessage } from '@/lib/notifications';
import { getEnv } from '@/lib/env';
import { logger } from '@/lib/logger';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

/**
 * GET /api/cron/reminders — send appointment reminders.
 *
 * Scheduled hourly (see vercel.json). Each run covers a one-hour window, which
 * is why the schedule and the window width must stay in step: widen the cron
 * interval without widening the window and bookings fall through the gap.
 *
 * Idempotent per booking: `notification_logs` is consulted first, so a retried
 * or double-fired run does not message the same customer twice.
 */

/** Reminder kinds and how far ahead of the appointment they fire. */
const REMINDERS = [
  { type: 'h1' as const, hoursAhead: 24, logType: 'reminder_h1' },
  { type: '2h' as const, hoursAhead: 2, logType: 'reminder_2h' },
];

const WINDOW_MS = 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  // Vercel Cron sends the secret as a bearer token. Without a configured secret
  // the endpoint stays closed rather than defaulting to open — an open reminder
  // trigger is a free way to spam every upcoming customer.
  const secret = getEnv().CRON_SECRET;
  if (!secret) {
    return errorResponse('NOT_CONFIGURED', 'CRON_SECRET belum diset', 503);
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return errorResponse('UNAUTHORIZED', 'Token cron tidak valid', 401);
  }

  try {
    const admin = getAdminClient();
    const now = Date.now();
    const summary: Record<string, number> = {};

    for (const reminder of REMINDERS) {
      const windowStart = new Date(now + reminder.hoursAhead * 60 * 60 * 1000);
      const windowEnd = new Date(windowStart.getTime() + WINDOW_MS);

      const { data: bookings, error } = await admin
        .from('bookings')
        .select(
          '*, users:customer_id(id, full_name, phone, email), barbers:barber_id(name)'
        )
        .in('status', ['PENDING', 'CONFIRMED'])
        .gte('start_time', windowStart.toISOString())
        .lt('start_time', windowEnd.toISOString());

      if (error) {
        logger.error('Reminder query failed', error, { reminder: reminder.type });
        continue;
      }

      let sent = 0;

      for (const booking of bookings || []) {
        const customer = booking.users as {
          id?: string;
          full_name?: string;
          phone?: string;
          email?: string;
        } | null;
        if (!customer?.id) continue;

        const { count } = await admin
          .from('notification_logs')
          .select('id', { count: 'exact', head: true })
          .eq('booking_id', booking.id)
          .eq('type', reminder.logType);

        if (count && count > 0) continue;

        const start = new Date(booking.start_time);
        await notifyRecipient({
          bookingId: booking.id,
          recipient: { id: customer.id, phone: customer.phone, email: customer.email },
          type: reminder.logType,
          subject:
            reminder.type === 'h1'
              ? 'Pengingat: jadwal barbershop besok'
              : 'Pengingat: jadwal barbershop 2 jam lagi',
          message: reminderMessage({
            customerName: customer.full_name || 'Pelanggan',
            barberName: (booking.barbers as { name?: string } | null)?.name || 'Barber',
            date: format(start, 'dd MMMM yyyy', { locale: localeId }),
            time: format(start, 'HH:mm'),
            bookingNumber: booking.booking_number,
            reminderType: reminder.type,
          }),
        });
        sent += 1;
      }

      summary[reminder.logType] = sent;
    }

    logger.info('Reminder run finished', summary);
    return jsonResponse({ sent: summary });
  } catch (e) {
    return handleError(e, 'Cron reminders');
  }
}
