import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, getAdminClient } from '@/lib/api-helpers';

// POST /api/webhooks/n8n — Receive callbacks from n8n
export async function POST(request: NextRequest) {
  // Validate webhook secret
  const secret = request.headers.get('X-Webhook-Secret');
  if (secret !== process.env.N8N_WEBHOOK_SECRET) {
    return errorResponse('UNAUTHORIZED', 'Invalid webhook secret', 401);
  }

  try {
    const body = await request.json();
    const { event, booking_id, data: eventData } = body;

    const admin = getAdminClient();

    switch (event) {
      case 'reminder.h1.sent': {
        // Mark H-1 reminder as sent
        await admin.from('bookings').update({ reminder_h1_sent: true }).eq('id', booking_id);
        break;
      }
      case 'reminder.2h.sent': {
        // Mark 2-hour reminder as sent
        await admin.from('bookings').update({ reminder_2h_sent: true }).eq('id', booking_id);
        break;
      }
      case 'review.request.sent': {
        // Mark review request as sent
        await admin.from('bookings').update({ review_sent: true }).eq('id', booking_id);
        break;
      }
      case 'notification.status': {
        // Log notification status from n8n
        if (eventData) {
          await admin.from('notification_logs').insert({
            booking_id: booking_id || null,
            channel: eventData.channel || 'whatsapp',
            type: eventData.type || 'unknown',
            status: eventData.status || 'sent',
            payload: eventData,
          });
        }
        break;
      }
      default:
        console.log('Unknown n8n webhook event:', event);
    }

    return jsonResponse({ received: true, event });
  } catch {
    return errorResponse('INTERNAL_ERROR', 'Webhook processing failed', 500);
  }
}
