import { NextRequest } from 'next/server';
import { jsonResponse, errorResponse, requireAuth, requireRole, getAdminClient, formatPrice } from '@/lib/api-helpers';
import { triggerN8nWebhook, logNotification, sendWhatsApp, bookingConfirmedMessage } from '@/lib/notifications';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// POST /api/bookings — Create new booking (customer)
export async function POST(request: NextRequest) {
  const user = await requireAuth();
  if (user instanceof Response) return user;

  try {
    const { barber_id, service_ids, start_time, notes } = await request.json();

    if (!barber_id || !service_ids?.length || !start_time) {
      return errorResponse('VALIDATION_ERROR', 'barber_id, service_ids, dan start_time wajib diisi');
    }

    const admin = getAdminClient();

    // Get services
    const { data: services } = await admin.from('services').select('*').in('id', service_ids).eq('is_active', true);
    if (!services || services.length === 0) {
      return errorResponse('NOT_FOUND', 'Layanan tidak ditemukan');
    }

    const totalDuration = services.reduce((sum, s) => sum + s.duration_min, 0);
    const totalPrice = services.reduce((sum, s) => sum + Number(s.price), 0);

    // Calculate end time
    const startDate = new Date(start_time);
    const endDate = new Date(startDate.getTime() + totalDuration * 60 * 1000);

    // Get settings for buffer
    const { data: settings } = await admin.from('shop_settings').select('buffer_time_min').limit(1).single();
    const bufferMs = (settings?.buffer_time_min || 10) * 60 * 1000;

    // Check for conflicts (double booking prevention)
    const dayStart = new Date(startDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(startDate);
    dayEnd.setHours(23, 59, 59, 999);

    const { data: existing } = await admin
      .from('bookings')
      .select('*')
      .eq('barber_id', barber_id)
      .gte('start_time', dayStart.toISOString())
      .lte('start_time', dayEnd.toISOString())
      .not('status', 'in', '("CANCELLED","NO_SHOW")');

    const hasConflict = (existing || []).some((b) => {
      const bStart = new Date(b.start_time).getTime();
      const bEnd = new Date(b.end_time).getTime() + bufferMs;
      const newEnd = endDate.getTime() + bufferMs;
      return startDate.getTime() < bEnd && bStart < newEnd;
    });

    if (hasConflict) {
      return errorResponse('SLOT_NOT_AVAILABLE', 'Slot waktu yang dipilih sudah tidak tersedia');
    }

    // Generate booking number
    const { data: numberResult } = await admin.rpc('generate_booking_number');
    const bookingNumber = numberResult || `BB-${format(startDate, 'yyyyMMdd')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;

    // Create booking
    const { data: booking, error } = await admin.from('bookings').insert({
      booking_number: bookingNumber,
      customer_id: user.id,
      barber_id,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      status: 'PENDING',
      total_price: totalPrice,
      total_duration: totalDuration,
      notes: notes || null,
      reschedule_count: 0,
    }).select().single();

    if (error) {
      if (error.code === '23505') {
        return errorResponse('SLOT_NOT_AVAILABLE', 'Slot waktu yang dipilih baru saja dipesan oleh pengguna lain', 400);
      }
      return errorResponse('DB_ERROR', error.message, 500);
    }

    // Create booking_services
    const bookingServices = services.map((s) => ({
      booking_id: booking.id,
      service_id: s.id,
      service_name: s.name,
      price: Number(s.price),
      duration: s.duration_min,
    }));
    await admin.from('booking_services').insert(bookingServices);

    // Get barber info for notifications
    const { data: barber } = await admin.from('barbers').select('name').eq('id', barber_id).single();

    // Trigger n8n webhook
    await triggerN8nWebhook('booking.created', {
      booking: {
        id: booking.id,
        booking_number: bookingNumber,
        customer: { name: user.full_name, phone: user.phone, email: user.email },
        barber: { name: barber?.name },
        services: services.map((s) => s.name),
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        total_price: totalPrice,
      },
    });

    // Send WhatsApp notification to customer
    if (user.phone) {
      const waResult = await sendWhatsApp(
        user.phone,
        bookingConfirmedMessage({
          customerName: user.full_name,
          services: services.map((s) => s.name).join(', '),
          barberName: barber?.name || 'Barber',
          date: format(startDate, 'dd MMMM yyyy', { locale: localeId }),
          time: format(startDate, 'HH:mm'),
          totalPrice: formatPrice(totalPrice),
          bookingNumber,
        })
      );

      await logNotification({
        bookingId: booking.id,
        recipientId: user.id,
        channel: 'whatsapp',
        type: 'booking_created',
        status: waResult.success ? 'sent' : 'failed',
      });
    }

    return jsonResponse({ ...booking, services: bookingServices }, 201);
  } catch (e) {
    console.error('Create booking error:', e);
    return errorResponse('INTERNAL_ERROR', 'Terjadi kesalahan server', 500);
  }
}

// GET /api/bookings — List all bookings (admin)
export async function GET(request: NextRequest) {
  const user = await requireRole('admin');
  if (user instanceof Response) return user;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const page = parseInt(searchParams.get('page') || '1');
  const perPage = parseInt(searchParams.get('per_page') || '20');

  const admin = getAdminClient();
  let query = admin
    .from('bookings')
    .select('*, users:customer_id(full_name, email, phone), barbers:barber_id(name)', { count: 'exact' })
    .order('start_time', { ascending: false })
    .range((page - 1) * perPage, page * perPage - 1);

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error, count } = await query;
  if (error) return errorResponse('DB_ERROR', error.message, 500);

  return jsonResponse(data, 200);
}
