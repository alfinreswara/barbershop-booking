import { createAdminClient } from './supabase/server';
import { getEnv, hasEmailNotifications, hasWhatsAppNotifications, hasN8nWebhooks } from './env';
import { logger } from './logger';

// =============================================
// WhatsApp via Fonnte
// =============================================
export async function sendWhatsApp(phone: string, message: string) {
  if (!hasWhatsAppNotifications()) {
    logger.warn('FONNTE_API_TOKEN not set, skipping WhatsApp');
    return { success: false, error: 'Token not configured' };
  }
  const token = getEnv().FONNTE_API_TOKEN!;

  try {
    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ target: phone, message }),
    });
    const data = await res.json();
    return { success: data.status, data };
  } catch (error) {
    logger.error('WhatsApp send error', error);
    return { success: false, error: String(error) };
  }
}

// =============================================
// Email via Resend
// =============================================
export async function sendEmail(to: string, subject: string, html: string) {
  if (!hasEmailNotifications()) {
    logger.warn('RESEND_API_KEY / NOTIFICATION_FROM_EMAIL not set, skipping email');
    return { success: false, error: 'API key not configured' };
  }
  const env = getEnv();

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY!}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.NOTIFICATION_FROM_EMAIL!,
        to: [to],
        subject,
        html,
      }),
    });
    const data = await res.json();
    // Resend answers 4xx with a JSON body rather than throwing. Without this
    // check a rejected send (unverified domain, sandbox recipient limits) was
    // recorded in notification_logs as `sent`.
    if (!res.ok) {
      logger.warn('Email rejected by provider', { status: res.status, response: data });
      return { success: false, error: `Resend ${res.status}`, data };
    }
    return { success: true, data };
  } catch (error) {
    logger.error('Email send error', error);
    return { success: false, error: String(error) };
  }
}

// =============================================
// n8n Webhook trigger
// =============================================
export async function triggerN8nWebhook(event: string, payload: Record<string, unknown>) {
  if (!hasN8nWebhooks()) {
    logger.warn('N8N_WEBHOOK_URL / N8N_WEBHOOK_SECRET not set, skipping webhook');
    return { success: false, error: 'Webhook URL not configured' };
  }
  const env = getEnv();

  try {
    const res = await fetch(env.N8N_WEBHOOK_URL!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': env.N8N_WEBHOOK_SECRET!,
      },
      body: JSON.stringify({ event, ...payload }),
    });
    const data = await res.json();
    return { success: true, data };
  } catch (error) {
    logger.error('n8n webhook error', error);
    return { success: false, error: String(error) };
  }
}

// =============================================
// Combined customer notification
// =============================================

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Render a plain-text template as email HTML.
 *
 * The templates below are written for WhatsApp; reusing them verbatim keeps the
 * two channels from drifting apart. Escaping matters because customer-supplied
 * values (names, cancellation reasons) are interpolated into them.
 */
function textToHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;font-size:15px;line-height:1.6;white-space:pre-wrap">${escaped}</div>`;
}

/**
 * Send one notification over every channel the customer can be reached on and
 * record each attempt.
 *
 * Notifications are best-effort: a failing provider must never fail the booking
 * that triggered it, so everything here is caught and logged. Channels are
 * attempted in parallel — awaiting them in sequence added the WhatsApp timeout
 * to the email timeout on the request's critical path.
 */
export async function notifyRecipient(params: {
  bookingId: string;
  recipient: { id: string; phone?: string | null; email?: string | null };
  type: string;
  subject: string;
  message: string;
}): Promise<void> {
  const { bookingId, recipient, type, subject, message } = params;

  const attempts: Promise<void>[] = [];

  if (recipient.phone) {
    attempts.push(
      (async () => {
        const result = await sendWhatsApp(recipient.phone!, message);
        await logNotification({
          bookingId,
          recipientId: recipient.id,
          channel: 'whatsapp',
          type,
          status: result.success ? 'sent' : 'failed',
        });
      })().catch((e) => logger.warn('WhatsApp notification failed', { type, error: String(e) }))
    );
  }

  if (recipient.email) {
    attempts.push(
      (async () => {
        const result = await sendEmail(recipient.email!, subject, textToHtml(message));
        await logNotification({
          bookingId,
          recipientId: recipient.id,
          channel: 'email',
          type,
          status: result.success ? 'sent' : 'failed',
        });
      })().catch((e) => logger.warn('Email notification failed', { type, error: String(e) }))
    );
  }

  await Promise.all(attempts);
}

/**
 * Notify the barber assigned to a booking, if their row is linked to an
 * account. A barber's day changes when a booking lands, moves or disappears,
 * and until now nothing told them — they had to open /barber and compare.
 *
 * Silently does nothing for an unlinked barber: there is no one to reach.
 */
export async function notifyBarber(params: {
  bookingId: string;
  barberId: string;
  type: string;
  subject: string;
  message: string;
}): Promise<void> {
  const { bookingId, barberId, type, subject, message } = params;

  try {
    const admin = createAdminClient();
    const { data: barber } = await admin
      .from('barbers')
      .select('user_id, users:user_id(id, phone, email)')
      .eq('id', barberId)
      .maybeSingle();

    const account = barber?.users as
      | { id?: string; phone?: string | null; email?: string | null }
      | null;

    if (!account?.id) return;

    await notifyRecipient({
      bookingId,
      recipient: { id: account.id, phone: account.phone, email: account.email },
      type,
      subject,
      message,
    });
  } catch (e) {
    logger.warn('Barber notification failed', { type, error: String(e) });
  }
}

// =============================================
// Log notification to DB
// =============================================
export async function logNotification(params: {
  bookingId?: string;
  recipientId?: string;
  channel: 'whatsapp' | 'email' | 'push';
  type: string;
  status: 'sent' | 'failed' | 'pending';
  payload?: Record<string, unknown>;
}) {
  const supabase = createAdminClient();
  await supabase.from('notification_logs').insert({
    booking_id: params.bookingId,
    recipient_id: params.recipientId,
    channel: params.channel,
    type: params.type,
    status: params.status,
    payload: params.payload || {},
  });
}

// =============================================
// Notification templates
// =============================================
export function bookingConfirmedMessage(data: {
  customerName: string;
  services: string;
  barberName: string;
  date: string;
  time: string;
  totalPrice: string;
  bookingNumber: string;
}) {
  return `✅ Booking Dikonfirmasi!

Halo ${data.customerName}, booking kamu sudah dikonfirmasi.

📋 Detail:
• Layanan: ${data.services}
• Barber: ${data.barberName}
• Tanggal: ${data.date}
• Jam: ${data.time}
• Total: ${data.totalPrice}

No. Booking: ${data.bookingNumber}

Sampai jumpa! 💈`;
}

export function reminderMessage(data: {
  customerName: string;
  barberName: string;
  date: string;
  time: string;
  bookingNumber: string;
  reminderType: 'h1' | '2h';
}) {
  const intro = data.reminderType === 'h1'
    ? `Hai ${data.customerName}, ini pengingat bahwa kamu punya jadwal barbershop besok!`
    : `Hai ${data.customerName}, 2 jam lagi jadwal barbershop kamu!`;

  return `⏰ Pengingat Booking

${intro}

📋 Detail:
• Barber: ${data.barberName}
• Tanggal: ${data.date}
• Jam: ${data.time}
• No. Booking: ${data.bookingNumber}

Jangan lupa ya! 💈`;
}

export function bookingRescheduledMessage(data: {
  customerName: string;
  bookingNumber: string;
  newSchedule: string;
}) {
  return `📅 Booking Dijadwalkan Ulang

Halo ${data.customerName}, booking ${data.bookingNumber} berhasil dijadwalkan ulang.

Jadwal baru: ${data.newSchedule}

Sampai jumpa! 💈`;
}

/** Sent to the barber, not the customer — their day just changed. */
export function barberScheduleMessage(data: {
  barberName: string;
  event: 'created' | 'cancelled' | 'rescheduled';
  customerName: string;
  services?: string;
  date: string;
  time: string;
  bookingNumber: string;
}) {
  const heading = {
    created: '🆕 Booking Baru',
    cancelled: '❌ Booking Dibatalkan',
    rescheduled: '📅 Booking Dijadwalkan Ulang',
  }[data.event];

  const intro = {
    created: 'Ada booking baru untuk kamu.',
    cancelled: 'Satu booking di jadwalmu dibatalkan.',
    rescheduled: 'Satu booking di jadwalmu dipindah.',
  }[data.event];

  return `${heading}

Halo ${data.barberName}, ${intro}

📋 Detail:
• Pelanggan: ${data.customerName}${data.services ? `\n• Layanan: ${data.services}` : ''}
• Tanggal: ${data.date}
• Jam: ${data.time}

No. Booking: ${data.bookingNumber}`;
}

export function reviewRequestMessage(data: {
  customerName: string;
  barberName: string;
  reviewUrl: string;
}) {
  return `Terima kasih sudah mengunjungi kami! 🙏

Bagaimana pengalaman kamu dengan ${data.barberName}?
Berikan rating di sini: ${data.reviewUrl}

Feedback kamu sangat berarti! ⭐`;
}

export function bookingCancelledMessage(data: {
  customerName: string;
  bookingNumber: string;
  reason?: string;
}) {
  return `❌ Booking Dibatalkan

Halo ${data.customerName}, booking ${data.bookingNumber} telah dibatalkan.${
    data.reason ? `\n\nAlasan: ${data.reason}` : ''
  }

Silakan booking ulang kapan saja! 💈`;
}
