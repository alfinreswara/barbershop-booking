import { createAdminClient } from './supabase/server';

// =============================================
// WhatsApp via Fonnte
// =============================================
export async function sendWhatsApp(phone: string, message: string) {
  const token = process.env.FONNTE_API_TOKEN;
  if (!token) {
    console.warn('FONNTE_API_TOKEN not set, skipping WhatsApp');
    return { success: false, error: 'Token not configured' };
  }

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
    console.error('WhatsApp send error:', error);
    return { success: false, error: String(error) };
  }
}

// =============================================
// Email via Resend
// =============================================
export async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('RESEND_API_KEY not set, skipping email');
    return { success: false, error: 'API key not configured' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Barbershop <noreply@yourdomain.com>',
        to: [to],
        subject,
        html,
      }),
    });
    const data = await res.json();
    return { success: true, data };
  } catch (error) {
    console.error('Email send error:', error);
    return { success: false, error: String(error) };
  }
}

// =============================================
// n8n Webhook trigger
// =============================================
export async function triggerN8nWebhook(event: string, payload: Record<string, unknown>) {
  const webhookUrl = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!webhookUrl) {
    console.warn('N8N_WEBHOOK_URL not set, skipping webhook');
    return { success: false, error: 'Webhook URL not configured' };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secret ? { 'X-Webhook-Secret': secret } : {}),
      },
      body: JSON.stringify({ event, ...payload }),
    });
    const data = await res.json();
    return { success: true, data };
  } catch (error) {
    console.error('n8n webhook error:', error);
    return { success: false, error: String(error) };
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
