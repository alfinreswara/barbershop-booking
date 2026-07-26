import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, getAdminClient } from '@/lib/api-helpers';
import { logger } from '@/lib/logger';
import { timingSafeEqual } from 'crypto';

function safeEqual(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

// POST /api/webhooks/n8n — Receive callbacks from n8n
export async function POST(request: NextRequest) {
  const configuredSecret = process.env.N8N_WEBHOOK_SECRET;

  if (!configuredSecret) {
    logger.error('N8N_WEBHOOK_SECRET is not configured');
    return errorResponse('MISCONFIGURED', 'Webhook secret not configured', 503);
  }

  const secret = request.headers.get('X-Webhook-Secret') || '';
  if (!safeEqual(secret, configuredSecret)) {
    logger.warn('n8n webhook rejected: invalid secret');
    return errorResponse('UNAUTHORIZED', 'Invalid webhook secret', 401);
  }

  try {
    const body = await request.json();
    const { event, booking_id, data: eventData } = body as {
      event?: string;
      booking_id?: string;
      data?: Record<string, unknown>;
    };

    if (!event || typeof event !== 'string') {
      return errorResponse('VALIDATION_ERROR', 'event wajib diisi');
    }

    const admin = getAdminClient();

    switch (event) {
      case 'reminder.h1.sent': {
        if (!booking_id) return errorResponse('VALIDATION_ERROR', 'booking_id wajib');
        const { error } = await admin
          .from('bookings')
          .update({ reminder_h1_sent: true })
          .eq('id', booking_id);
        if (error) return errorResponse('DB_ERROR', error.message, 500);
        break;
      }
      case 'reminder.2h.sent': {
        if (!booking_id) return errorResponse('VALIDATION_ERROR', 'booking_id wajib');
        const { error } = await admin
          .from('bookings')
          .update({ reminder_2h_sent: true })
          .eq('id', booking_id);
        if (error) return errorResponse('DB_ERROR', error.message, 500);
        break;
      }
      case 'review.request.sent': {
        if (!booking_id) return errorResponse('VALIDATION_ERROR', 'booking_id wajib');
        const { error } = await admin
          .from('bookings')
          .update({ review_sent: true })
          .eq('id', booking_id);
        if (error) return errorResponse('DB_ERROR', error.message, 500);
        break;
      }
      case 'notification.status': {
        if (eventData) {
          const { error } = await admin.from('notification_logs').insert({
            booking_id: booking_id || null,
            channel: (eventData.channel as string) || 'whatsapp',
            type: (eventData.type as string) || 'unknown',
            status: (eventData.status as string) || 'sent',
            payload: eventData,
          });
          if (error) {
            logger.warn('Failed to insert notification log from webhook', {
              message: error.message,
            });
          }
        }
        break;
      }
      default:
        logger.warn('Unknown n8n webhook event', { event });
    }

    logger.info('n8n webhook processed', { event, booking_id });
    return jsonResponse({ received: true, event });
  } catch (e) {
    logger.error('n8n webhook processing failed', e);
    return errorResponse('INTERNAL_ERROR', 'Webhook processing failed', 500);
  }
}
