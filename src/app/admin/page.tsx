'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CalendarDays, DollarSign, Users, Clock, Scissors,
  Download, BarChart3, UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch, formatPrice, formatDateTime, STATUS_LABELS, STATUS_COLORS } from '@/lib/api-client';
import type { AdminDashboardResponse } from '@/types/api';
import Link from 'next/link';

import { createClient } from '@/lib/supabase/client';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AdminDashboardResponse>('/api/admin/dashboard').then((r) => {
      if (r.data) setStats(r.data);
      setLoading(false);
    });

    const supabase = createClient();
    
    // Subscribe to new booking inserts for real-time admin notifications
    const channel = supabase
      .channel('admin-bookings')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bookings' },
        async (payload) => {
          // Show browser notification if permitted
          if (Notification.permission === 'granted') {
            new Notification('Booking Baru Masuk!', {
              body: `Pemesanan baru #${payload.new.booking_number} berhasil diterima.`,
            });
          }
          // Refresh dashboard data
          apiFetch<AdminDashboardResponse>('/api/admin/dashboard').then((r) => {
            if (r.data) setStats(r.data);
          });
        }
      )
      .subscribe();

    // Request notification permission from admin
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission();
      }
    }

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const statCards = stats
    ? [
        { icon: CalendarDays, label: 'Booking Hari Ini', value: stats.todayBookings, color: 'text-blue-600 bg-blue-100' },
        { icon: DollarSign, label: 'Revenue Hari Ini', value: formatPrice(stats.todayRevenue), color: 'text-green-600 bg-green-100' },
        { icon: Clock, label: 'Pending', value: stats.pendingBookings, color: 'text-yellow-600 bg-yellow-100' },
        { icon: Users, label: 'Total Pelanggan', value: stats.totalCustomers, color: 'text-purple-600 bg-purple-100' },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <Button asChild variant="outline" size="sm">
            <a href="/api/admin/export/bookings?format=csv" download>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </a>
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {loading
            ? [1, 2, 3, 4].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-5"><div className="h-12 bg-muted rounded" /></CardContent>
                </Card>
              ))
            : statCards.map((stat) => (
                <Card key={stat.label}>
                  <CardContent className="p-5 flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                      <stat.icon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      <p className="text-xl font-bold">{stat.value}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
          {[
            { href: '/admin/bookings', icon: CalendarDays, label: 'Bookings' },
            { href: '/admin/services', icon: Scissors, label: 'Layanan' },
            { href: '/admin/barbers', icon: UserCheck, label: 'Barber' },
            { href: '/admin/customers', icon: Users, label: 'Pelanggan' },
            { href: '/admin/reports', icon: BarChart3, label: 'Laporan' },
          ].map((link) => (
            <Button key={link.href} asChild variant="outline" className="h-auto py-4 flex-col gap-2">
              <Link href={link.href}>
                <link.icon className="h-5 w-5 text-amber-600" />
                <span className="text-sm">{link.label}</span>
              </Link>
            </Button>
          ))}
        </div>

        {/* Recent Bookings */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Booking Terbaru</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/bookings" className="text-amber-600">Lihat Semua</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-muted rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 font-medium">No. Booking</th>
                      <th className="pb-2 font-medium">Pelanggan</th>
                      <th className="pb-2 font-medium">Barber</th>
                      <th className="pb-2 font-medium">Jadwal</th>
                      <th className="pb-2 font-medium">Total</th>
                      <th className="pb-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(stats?.recentBookings || []).map((b) => (
                      <tr key={b.id} className="border-b last:border-0">
                        <td className="py-3 font-mono text-xs">{b.booking_number}</td>
                        <td className="py-3">{b.users?.full_name || '-'}</td>
                        <td className="py-3">{b.barbers?.name || '-'}</td>
                        <td className="py-3 text-xs">{formatDateTime(b.start_time)}</td>
                        <td className="py-3 font-medium">{formatPrice(b.total_price)}</td>
                        <td className="py-3">
                          <Badge className={`${STATUS_COLORS[b.status]} text-xs`}>
                            {STATUS_LABELS[b.status]}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
