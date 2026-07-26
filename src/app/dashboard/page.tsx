'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import {
  CalendarCheck, Clock, Star, X, RefreshCcw, Loader2, CalendarDays,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { apiFetch, formatPrice, formatDate, formatTime, STATUS_LABELS, STATUS_COLORS } from '@/lib/api-client';
import type { BookingWithRelations, SlotAvailability } from '@/types/api';
import { toast } from 'sonner';
import { format, isBefore, startOfDay, addDays } from 'date-fns';
import Link from 'next/link';

export default function DashboardPage() {
  const { user } = useAuthContext();
  const [bookings, setBookings] = useState<BookingWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingId, setCancellingId] = useState('');
  const [reviewData, setReviewData] = useState<{ bookingId: string; barberId: string; rating: number; comment: string }>({
    bookingId: '', barberId: '', rating: 5, comment: '',
  });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [rescheduleId, setRescheduleId] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>();
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<string[]>([]);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);

  const fetchBookings = useCallback(async () => {
    const res = await apiFetch<BookingWithRelations[]>('/api/bookings/my');
    if (res.data) setBookings(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Awaited so the first setState lands after the fetch, not synchronously
    // during the effect (react-hooks/set-state-in-effect).
    void (async () => {
      await fetchBookings();
    })();
  }, [fetchBookings]);

  const now = new Date();
  const upcoming = bookings.filter(
    (b) => ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status) && new Date(b.start_time) >= now
  );
  const history = bookings.filter(
    (b) => ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(b.status) || new Date(b.start_time) < now
  );

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    const res = await apiFetch(`/api/bookings/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason: cancelReason }),
    });
    if (res.success) {
      toast.success('Booking berhasil dibatalkan');
      fetchBookings();
    } else {
      toast.error(res.error?.message || 'Gagal membatalkan');
    }
    setCancellingId('');
    setCancelReason('');
  };

  const handleReview = async () => {
    setSubmittingReview(true);
    const res = await apiFetch('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({
        booking_id: reviewData.bookingId,
        rating: reviewData.rating,
        comment: reviewData.comment,
      }),
    });
    if (res.success) {
      toast.success('Ulasan berhasil dikirim! ⭐');
      fetchBookings();
    } else {
      toast.error(res.error?.message || 'Gagal mengirim ulasan');
    }
    setSubmittingReview(false);
    setReviewData({ bookingId: '', barberId: '', rating: 5, comment: '' });
  };

  const fetchRescheduleSlots = async (booking: BookingWithRelations, date: Date) => {
    setLoadingRescheduleSlots(true);
    setRescheduleTime('');
    const dateStr = format(date, 'yyyy-MM-dd');
    const serviceIds = (booking.booking_services || []).map((bs) => bs.service_id).join(',');
    const res = await apiFetch<SlotAvailability>(
      `/api/slots/available?date=${dateStr}&barber_id=${booking.barber_id}&service_ids=${serviceIds}`
    );
    setRescheduleSlots(res.data?.slots?.[0]?.available_times ?? []);
    setLoadingRescheduleSlots(false);
  };

  const handleReschedule = async (bookingId: string) => {
    if (!rescheduleDate || !rescheduleTime) return;
    const newStart = `${format(rescheduleDate, 'yyyy-MM-dd')}T${rescheduleTime}:00+07:00`;
    const res = await apiFetch(`/api/bookings/${bookingId}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ new_start_time: newStart }),
    });
    if (res.success) {
      toast.success('Jadwal berhasil diubah!');
      fetchBookings();
    } else {
      toast.error(res.error?.message || 'Gagal reschedule');
    }
    setRescheduleId('');
    setRescheduleDate(undefined);
    setRescheduleTime('');
  };

  const BookingCard = ({
    booking,
    showActions,
  }: {
    booking: BookingWithRelations;
    showActions: boolean;
  }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-amber-100 text-amber-800 text-sm font-semibold">
                {booking.barbers?.name?.[0] || '?'}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold">{booking.barbers?.name}</p>
              <p className="text-xs text-muted-foreground font-mono">{booking.booking_number}</p>
            </div>
          </div>
          <Badge className={STATUS_COLORS[booking.status]}>
            {STATUS_LABELS[booking.status]}
          </Badge>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(booking.start_time)}
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            {formatTime(booking.start_time)} ({booking.total_duration} mnt)
          </div>
        </div>

        <div className="mt-2 text-sm">
          <span className="text-muted-foreground">Layanan: </span>
          {(booking.booking_services || []).map((bs) => bs.service_name).join(', ')}
        </div>

        <div className="mt-2 flex items-center justify-between">
          <span className="font-semibold text-amber-600">{formatPrice(booking.total_price)}</span>

          {showActions && (
            <div className="flex gap-2">
              {/* Reschedule */}
              {['PENDING', 'CONFIRMED'].includes(booking.status) && booking.reschedule_count < 1 && (
                <Dialog open={rescheduleId === booking.id} onOpenChange={(o) => !o && setRescheduleId('')}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" onClick={() => setRescheduleId(booking.id)}>
                      <RefreshCcw className="mr-1 h-3.5 w-3.5" /> Reschedule
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Reschedule Booking</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <Calendar
                        mode="single"
                        selected={rescheduleDate}
                        onSelect={(d) => {
                          setRescheduleDate(d);
                          if (d) fetchRescheduleSlots(booking, d);
                        }}
                        disabled={(date) => isBefore(date, startOfDay(new Date())) || isBefore(addDays(new Date(), 30), date)}
                      />
                      {rescheduleDate && (
                        loadingRescheduleSlots ? (
                          <div className="text-center py-4"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div>
                        ) : rescheduleSlots.length === 0 ? (
                          <p className="text-sm text-center text-muted-foreground">Tidak ada slot tersedia</p>
                        ) : (
                          <div className="grid grid-cols-4 gap-2">
                            {rescheduleSlots.map((t) => (
                              <Button
                                key={t}
                                size="sm"
                                variant={rescheduleTime === t ? 'default' : 'outline'}
                                className={rescheduleTime === t ? 'bg-amber-600' : ''}
                                onClick={() => setRescheduleTime(t)}
                              >
                                {t}
                              </Button>
                            ))}
                          </div>
                        )
                      )}
                    </div>
                    <DialogFooter>
                      <Button
                        className="bg-amber-600 hover:bg-amber-700"
                        disabled={!rescheduleDate || !rescheduleTime}
                        onClick={() => handleReschedule(booking.id)}
                      >
                        Konfirmasi Reschedule
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}

              {/* Cancel */}
              {['PENDING', 'CONFIRMED'].includes(booking.status) && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="destructive">
                      <X className="mr-1 h-3.5 w-3.5" /> Batal
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Batalkan Booking?</DialogTitle>
                    </DialogHeader>
                    <Textarea
                      placeholder="Alasan pembatalan (opsional)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Pembatalan minimal 2 jam sebelum jadwal.</p>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button variant="outline">Tidak</Button>
                      </DialogClose>
                      <Button
                        variant="destructive"
                        onClick={() => handleCancel(booking.id)}
                        disabled={cancellingId === booking.id}
                      >
                        Ya, Batalkan
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}

              {/* Review */}
              {booking.status === 'COMPLETED' && !booking.reviews?.length && (
                <Dialog
                  open={reviewData.bookingId === booking.id}
                  onOpenChange={(o) => !o && setReviewData({ bookingId: '', barberId: '', rating: 5, comment: '' })}
                >
                  <DialogTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setReviewData({ ...reviewData, bookingId: booking.id, barberId: booking.barber_id })}
                    >
                      <Star className="mr-1 h-3.5 w-3.5" /> Ulas
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Beri Ulasan</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="flex gap-1 justify-center">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button key={n} onClick={() => setReviewData({ ...reviewData, rating: n })}>
                            <Star
                              className={`h-8 w-8 ${n <= reviewData.rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`}
                            />
                          </button>
                        ))}
                      </div>
                      <Textarea
                        placeholder="Ceritakan pengalamanmu..."
                        value={reviewData.comment}
                        onChange={(e) => setReviewData({ ...reviewData, comment: e.target.value })}
                      />
                    </div>
                    <DialogFooter>
                      <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleReview} disabled={submittingReview}>
                        {submittingReview ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Kirim Ulasan
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Halo, {user?.full_name?.split(' ')[0]} 👋</h1>
            <p className="text-muted-foreground">Kelola booking kamu di sini</p>
          </div>
          <Button asChild className="bg-amber-600 hover:bg-amber-700">
            <Link href="/book"><CalendarCheck className="mr-2 h-4 w-4" /> Booking Baru</Link>
          </Button>
        </div>

        <Tabs defaultValue="upcoming">
          <TabsList className="mb-6">
            <TabsTrigger value="upcoming">Mendatang ({upcoming.length})</TabsTrigger>
            <TabsTrigger value="history">Riwayat ({history.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-4">
            {loading ? (
              [1, 2].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-5 space-y-3">
                    <div className="h-6 bg-muted rounded w-1/2" />
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-4 bg-muted rounded w-1/3" />
                  </CardContent>
                </Card>
              ))
            ) : upcoming.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <CalendarCheck className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">Belum ada booking mendatang</p>
                  <Button asChild className="mt-4 bg-amber-600 hover:bg-amber-700">
                    <Link href="/book">Booking Sekarang</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              upcoming.map((b) => <BookingCard key={b.id} booking={b} showActions />)
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            {history.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center text-muted-foreground">
                  Belum ada riwayat booking.
                </CardContent>
              </Card>
            ) : (
              history.map((b) => <BookingCard key={b.id} booking={b} showActions={b.status === 'COMPLETED'} />)
            )}
          </TabsContent>
        </Tabs>
      </div>
      <Footer />
    </div>
  );
}
