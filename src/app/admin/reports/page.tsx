'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, DollarSign, TrendingUp, BarChart3 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { RevenueReportResponse } from '@/types/api';
import Link from 'next/link';

export default function AdminReportsPage() {
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState<RevenueReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<RevenueReportResponse>(
      `/api/admin/reports/revenue?period=${period}`
    );
    if (res.data) setData(res.data);
    setLoading(false);
  }, [period]);

  useEffect(() => {
    void (async () => {
      await fetchReport();
    })();
  }, [fetchReport]);

  // Simple bar chart using divs
  const maxRevenue = data?.chartData
    ? Math.max(...data.chartData.map((d) => d.revenue), 1)
    : 1;

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold flex-1">Laporan Revenue</h1>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Harian</SelectItem>
              <SelectItem value="weekly">Mingguan</SelectItem>
              <SelectItem value="monthly">Bulanan</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold">{formatPrice(data?.totalRevenue || 0)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Booking</p>
                <p className="text-2xl font-bold">{data?.totalBookings || 0}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chart */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-amber-600" /> Revenue Chart
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-48 bg-muted rounded animate-pulse" />
            ) : data?.chartData?.length ? (
              <div className="flex items-end gap-1 h-48 overflow-x-auto">
                {data.chartData.map((d) => (
                  <div key={d.date} className="flex flex-col items-center flex-1 min-w-[24px]">
                    <div className="text-[10px] text-muted-foreground mb-1 font-mono">
                      {formatPrice(d.revenue)}
                    </div>
                    <div
                      className="w-full bg-amber-500 rounded-t transition-all hover:bg-amber-600 min-h-[4px]"
                      style={{ height: `${(d.revenue / maxRevenue) * 140}px` }}
                      title={`${d.date}: ${formatPrice(d.revenue)} (${d.bookings} booking)`}
                    />
                    <div className="text-[9px] text-muted-foreground mt-1 font-mono whitespace-nowrap">
                      {d.date.slice(5)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-48 flex items-center justify-center text-muted-foreground">
                Belum ada data untuk periode ini
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Top Services */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Top Layanan</CardTitle>
            </CardHeader>
            <CardContent>
              {(data?.topServices || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada data</p>
              ) : (
                <div className="space-y-3">
                  {(data?.topServices ?? []).slice(0, 5).map((s, i) => (
                    <div key={s.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-muted-foreground w-5">{i + 1}</span>
                        <div>
                          <p className="font-medium text-sm">{s.name}</p>
                          <p className="text-xs text-muted-foreground">{s.count} booking</p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm text-amber-600">{formatPrice(s.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Barbers */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Top Barber</CardTitle>
            </CardHeader>
            <CardContent>
              {(data?.topBarbers || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada data</p>
              ) : (
                <div className="space-y-3">
                  {(data?.topBarbers ?? []).slice(0, 5).map((b, i) => (
                    <div key={b.barber_id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-muted-foreground w-5">{i + 1}</span>
                        <div>
                          <p className="font-medium text-sm">{b.name}</p>
                          <p className="text-xs text-muted-foreground">{b.count} booking</p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm text-amber-600">{formatPrice(b.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
