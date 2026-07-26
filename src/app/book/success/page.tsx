'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, LayoutDashboard, CalendarCheck } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiFetch, formatPrice, formatDateTime } from '@/lib/api-client';
import type { BookingWithRelations } from '@/types/api';

function SuccessContent() {
  const searchParams = useSearchParams();
  const bookingId = searchParams.get('id');
  const [booking, setBooking] = useState<BookingWithRelations | null>(null);

  useEffect(() => {
    if (bookingId) {
      apiFetch<BookingWithRelations>(`/api/bookings/${bookingId}`).then(
        (r) => r.data && setBooking(r.data)
      );
    }
  }, [bookingId]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center space-y-6">
            <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>

            <div>
              <h1 className="text-2xl font-bold">Booking Berhasil! 🎉</h1>
              <p className="text-muted-foreground mt-1">
                Terima kasih, booking kamu sudah tercatat.
              </p>
            </div>

            {booking && (
              <div className="bg-muted rounded-lg p-4 text-left space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">No. Booking</span>
                  <span className="font-mono font-semibold">{booking.booking_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Barber</span>
                  <span>{booking.barbers?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jadwal</span>
                  <span>{formatDateTime(booking.start_time)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-semibold text-amber-600">{formatPrice(booking.total_price)}</span>
                </div>
              </div>
            )}

            <p className="text-sm text-muted-foreground">
              Konfirmasi akan dikirim via WhatsApp & Email.
            </p>

            <div className="flex flex-col gap-2">
              <Button asChild className="bg-amber-600 hover:bg-amber-700">
                <Link href="/dashboard">
                  <LayoutDashboard className="mr-2 h-4 w-4" /> Lihat Dashboard
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/book">
                  <CalendarCheck className="mr-2 h-4 w-4" /> Booking Lagi
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Footer />
    </div>
  );
}

export default function BookingSuccessPage() {
  return (
    <Suspense>
      <SuccessContent />
    </Suspense>
  );
}
