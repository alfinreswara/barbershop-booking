'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, CheckCircle, X, Play, Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatPrice, formatDateTime, STATUS_LABELS, STATUS_COLORS } from '@/lib/api-client';
import type { BookingWithRelations } from '@/types/api';
import { toast } from 'sonner';
import Link from 'next/link';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<BookingWithRelations[]>(
      `/api/bookings?status=${statusFilter}&per_page=100`
    );
    if (res.data) setBookings(res.data);
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => {
    void (async () => {
      await fetchBookings();
    })();
  }, [fetchBookings]);

  const updateStatus = async (id: string, status: string) => {
    const res = await apiFetch(`/api/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.success) {
      toast.success(`Status diubah ke ${STATUS_LABELS[status]}`);
      fetchBookings();
    } else {
      toast.error(res.error?.message || 'Gagal mengubah status');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold">Manajemen Booking</h1>
          <div className="ml-auto flex gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/admin/export/bookings?format=csv&status=${statusFilter}`} download>
                <Download className="mr-2 h-4 w-4" /> Export
              </a>
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">No. Booking</th>
                    <th className="px-4 py-3 text-left font-medium">Pelanggan</th>
                    <th className="px-4 py-3 text-left font-medium">Barber</th>
                    <th className="px-4 py-3 text-left font-medium">Jadwal</th>
                    <th className="px-4 py-3 text-left font-medium">Total</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-left font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [1, 2, 3].map((i) => (
                        <tr key={i} className="border-b">
                          <td colSpan={7} className="px-4 py-4"><div className="h-5 bg-muted rounded animate-pulse" /></td>
                        </tr>
                      ))
                    : bookings.map((b) => (
                        <tr key={b.id} className="border-b hover:bg-muted/30">
                          <td className="px-4 py-3 font-mono text-xs">{b.booking_number}</td>
                          <td className="px-4 py-3">
                            <div>
                              <p className="font-medium">{b.users?.full_name}</p>
                              <p className="text-xs text-muted-foreground">{b.users?.phone}</p>
                            </div>
                          </td>
                          <td className="px-4 py-3">{b.barbers?.name}</td>
                          <td className="px-4 py-3 text-xs">{formatDateTime(b.start_time)}</td>
                          <td className="px-4 py-3 font-medium">{formatPrice(b.total_price)}</td>
                          <td className="px-4 py-3">
                            <Badge className={`${STATUS_COLORS[b.status]} text-xs`}>{STATUS_LABELS[b.status]}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-1">
                              {b.status === 'PENDING' && (
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(b.id, 'CONFIRMED')}>
                                  <CheckCircle className="mr-1 h-3 w-3" /> Konfirmasi
                                </Button>
                              )}
                              {b.status === 'CONFIRMED' && (
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateStatus(b.id, 'IN_PROGRESS')}>
                                  <Play className="mr-1 h-3 w-3" /> Mulai
                                </Button>
                              )}
                              {b.status === 'IN_PROGRESS' && (
                                <Button size="sm" variant="outline" className="h-7 text-xs bg-green-50" onClick={() => updateStatus(b.id, 'COMPLETED')}>
                                  <CheckCircle className="mr-1 h-3 w-3" /> Selesai
                                </Button>
                              )}
                              {['PENDING', 'CONFIRMED'].includes(b.status) && (
                                <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500" onClick={() => updateStatus(b.id, 'CANCELLED')}>
                                  <X className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {!loading && bookings.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">Tidak ada booking ditemukan</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
