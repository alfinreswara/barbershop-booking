'use client';

import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import {
  CalendarDays, Clock, Play, CheckCircle, CalendarOff, Star, TrendingUp, Loader2, Trash2,
} from 'lucide-react';
import { useEffect, useState, useCallback } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { apiFetch, formatPrice, formatTime, STATUS_LABELS, STATUS_COLORS } from '@/lib/api-client';
import type { BarberTimeOff } from '@/types/database';
import type { BarberWithSchedules, BookingWithRelations } from '@/types/api';
import { toast } from 'sonner';
import { format, isToday, isTomorrow, startOfDay } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

export default function BarberDashboardPage() {
  const { user } = useAuthContext();
  const [todayBookings, setTodayBookings] = useState<BookingWithRelations[]>([]);
  const [timeOffs, setTimeOffs] = useState<BarberTimeOff[]>([]);
  const [loading, setLoading] = useState(true);
  const [barberId, setBarberId] = useState('');
  // Signed in with the barber role but no barbers row points at this account.
  const [notLinked, setNotLinked] = useState(false);
  const [newTimeOffDate, setNewTimeOffDate] = useState<Date | undefined>();
  const [newTimeOffReason, setNewTimeOffReason] = useState('');
  const [addingTimeOff, setAddingTimeOff] = useState(false);

  // Resolve strictly by the account link. There used to be a "if there is only
  // one barber, assume it's you" fallback, which handed a stranger's schedule —
  // and the power to complete their bookings — to any barber-role account.
  const findBarberId = useCallback(async () => {
    const res = await apiFetch<BarberWithSchedules[]>('/api/barbers');
    const linked = res.data?.find((b) => b.user_id === user?.id);
    if (!linked) return '';
    setBarberId(linked.id);
    return linked.id;
  }, [user]);

  const fetchData = useCallback(async () => {
    const bId = barberId || (await findBarberId());
    if (!bId) {
      setNotLinked(true);
      setLoading(false);
      return;
    }
    setNotLinked(false);

    // Bookings assigned to this barber — /api/bookings/my is customer-scoped and
    // would return the appointments they booked for themselves instead.
    const res = await apiFetch<BookingWithRelations[]>('/api/bookings/assigned');
    if (res.data) {
      setTodayBookings(
        res.data.filter(
          (b) => isToday(new Date(b.start_time)) || isTomorrow(new Date(b.start_time))
        )
      );
    }

    // Fetch time-offs
    const toRes = await apiFetch<BarberTimeOff[]>(`/api/barbers/${bId}/time-off`);
    if (toRes.data) setTimeOffs(toRes.data);

    setLoading(false);
  }, [barberId, findBarberId]);

  useEffect(() => {
    void (async () => {
      await fetchData();
    })();
  }, [fetchData]);

  const updateStatus = async (bookingId: string, status: string) => {
    const res = await apiFetch(`/api/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.success) {
      toast.success(`Status diubah ke ${STATUS_LABELS[status]}`);
      fetchData();
    } else {
      toast.error(res.error?.message || 'Gagal mengubah status');
    }
  };

  const addTimeOff = async () => {
    if (!newTimeOffDate || !barberId) return;
    setAddingTimeOff(true);
    const res = await apiFetch(`/api/barbers/${barberId}/time-off`, {
      method: 'POST',
      body: JSON.stringify({
        date: format(newTimeOffDate, 'yyyy-MM-dd'),
        reason: newTimeOffReason || undefined,
      }),
    });
    if (res.success) {
      toast.success('Time off berhasil ditambahkan');
      setNewTimeOffDate(undefined);
      setNewTimeOffReason('');
      fetchData();
    } else {
      toast.error(res.error?.message || 'Gagal menambahkan');
    }
    setAddingTimeOff(false);
  };

  const deleteTimeOff = async (timeoffId: string) => {
    await apiFetch(`/api/barbers/${barberId}/time-off?timeoff_id=${timeoffId}`, {
      method: 'DELETE',
    });
    toast.success('Time off dihapus');
    fetchData();
  };

  const completedToday = todayBookings.filter((b) => b.status === 'COMPLETED').length;
  const revenueToday = todayBookings
    .filter((b) => b.status === 'COMPLETED')
    .reduce((sum, b) => sum + Number(b.total_price), 0);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-5xl">
        <h1 className="text-2xl font-bold mb-6">Panel Barber</h1>

        {notLinked && !loading && (
          <Card className="mb-6 border-amber-300 bg-amber-50">
            <CardContent className="p-6">
              <p className="font-medium text-amber-900">Akun belum terhubung ke data barber</p>
              <p className="text-sm text-amber-800 mt-1">
                Jadwal dan time-off tidak bisa ditampilkan sampai admin menghubungkan akun{' '}
                <span className="font-mono">{user?.email}</span> ke salah satu barber lewat menu
                Admin &rarr; Barber &rarr; Edit &rarr; Email akun barber.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { icon: CalendarDays, label: 'Booking Hari Ini', value: todayBookings.length, color: 'text-blue-600 bg-blue-100' },
            { icon: CheckCircle, label: 'Selesai', value: completedToday, color: 'text-green-600 bg-green-100' },
            { icon: TrendingUp, label: 'Revenue Hari Ini', value: formatPrice(revenueToday), color: 'text-amber-600 bg-amber-100' },
            { icon: Star, label: 'Rating', value: '4.9', color: 'text-purple-600 bg-purple-100' },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stat.color}`}>
                  <stat.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="font-bold">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="today">
          <TabsList>
            <TabsTrigger value="today">Jadwal Hari Ini</TabsTrigger>
            <TabsTrigger value="timeoff">Time Off</TabsTrigger>
          </TabsList>

          <TabsContent value="today" className="space-y-4 mt-4">
            {loading ? (
              <Card className="animate-pulse">
                <CardContent className="p-8"><div className="h-20 bg-muted rounded" /></CardContent>
              </Card>
            ) : todayBookings.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center text-muted-foreground">
                  <CalendarDays className="mx-auto h-12 w-12 opacity-30 mb-3" />
                  <p>Tidak ada jadwal hari ini. Nikmati waktu luang! 🎉</p>
                </CardContent>
              </Card>
            ) : (
              todayBookings
                .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
                .map((booking) => (
                  <Card key={booking.id}>
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-lg font-semibold">
                              {formatTime(booking.start_time)}
                            </span>
                            <Badge className={STATUS_COLORS[booking.status]}>
                              {STATUS_LABELS[booking.status]}
                            </Badge>
                          </div>
                          <p className="text-sm font-medium">{booking.barbers?.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {(booking.booking_services || []).map((bs) => bs.service_name).join(', ')}
                          </p>
                          <p className="text-sm mt-1">
                            <Clock className="inline h-3.5 w-3.5 mr-1" />{booking.total_duration} menit ·{' '}
                            <span className="font-medium text-amber-600">{formatPrice(booking.total_price)}</span>
                          </p>
                          <p className="text-xs text-muted-foreground font-mono mt-1">{booking.booking_number}</p>
                        </div>

                        <div className="flex gap-2 shrink-0">
                          {booking.status === 'CONFIRMED' && (
                            <Button size="sm" onClick={() => updateStatus(booking.id, 'IN_PROGRESS')}>
                              <Play className="mr-1 h-3.5 w-3.5" /> Mulai
                            </Button>
                          )}
                          {booking.status === 'IN_PROGRESS' && (
                            <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => updateStatus(booking.id, 'COMPLETED')}>
                              <CheckCircle className="mr-1 h-3.5 w-3.5" /> Selesai
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
            )}
          </TabsContent>

          <TabsContent value="timeoff" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Tambah Time Off</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Calendar
                  mode="single"
                  selected={newTimeOffDate}
                  onSelect={setNewTimeOffDate}
                  disabled={(date) => date < startOfDay(new Date())}
                  className="rounded-md border mx-auto"
                />
                <div className="space-y-2">
                  <Label>Alasan (opsional)</Label>
                  <Input
                    value={newTimeOffReason}
                    onChange={(e) => setNewTimeOffReason(e.target.value)}
                    placeholder="Contoh: Libur nasional"
                  />
                </div>
                <Button
                  className="w-full bg-amber-600 hover:bg-amber-700"
                  onClick={addTimeOff}
                  disabled={!newTimeOffDate || addingTimeOff}
                >
                  {addingTimeOff && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <CalendarOff className="mr-2 h-4 w-4" /> Tambah Time Off
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Time Off Mendatang</CardTitle>
              </CardHeader>
              <CardContent>
                {timeOffs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Tidak ada time off</p>
                ) : (
                  <div className="space-y-2">
                    {timeOffs.map((to) => (
                      <div key={to.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                        <div>
                          <p className="font-medium">{format(new Date(to.date), 'dd MMMM yyyy', { locale: localeId })}</p>
                          {to.reason && <p className="text-xs text-muted-foreground">{to.reason}</p>}
                        </div>
                        <Button size="sm" variant="ghost" className="text-red-500" onClick={() => deleteTimeOff(to.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <Footer />
    </div>
  );
}
