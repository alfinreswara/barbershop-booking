'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ArrowLeft, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatPrice } from '@/lib/api-client';
import type { CustomerWithStats } from '@/types/api';
import Link from 'next/link';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // `search` is read at call time rather than tracked as a dependency so typing
  // in the box does not refetch — the form submit drives the query.
  const fetchCustomers = useCallback(async (term: string) => {
    setLoading(true);
    const q = term ? `?search=${encodeURIComponent(term)}` : '';
    const res = await apiFetch<CustomerWithStats[]>(`/api/admin/customers${q}`);
    if (res.data) setCustomers(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await fetchCustomers('');
    })();
  }, [fetchCustomers]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchCustomers(search);
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold flex-1">Daftar Pelanggan</h1>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2 mb-6">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, atau telepon..."
            className="flex-1"
          />
          <Button type="submit" variant="outline">
            <Search className="h-4 w-4" />
          </Button>
        </form>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium">Pelanggan</th>
                    <th className="px-4 py-3 text-left font-medium">Telepon</th>
                    <th className="px-4 py-3 text-left font-medium">Total Booking</th>
                    <th className="px-4 py-3 text-left font-medium">Selesai</th>
                    <th className="px-4 py-3 text-left font-medium">Total Spend</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [1, 2, 3].map((i) => (
                        <tr key={i} className="border-b">
                          <td colSpan={5} className="px-4 py-4"><div className="h-5 bg-muted rounded animate-pulse" /></td>
                        </tr>
                      ))
                    : customers.map((c) => (
                        <tr key={c.id} className="border-b hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-amber-100 text-amber-800 text-xs">
                                  {c.full_name?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{c.full_name}</p>
                                <p className="text-xs text-muted-foreground">{c.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">{c.phone || '-'}</td>
                          <td className="px-4 py-3">{c.stats?.total_bookings || 0}</td>
                          <td className="px-4 py-3">{c.stats?.completed || 0}</td>
                          <td className="px-4 py-3 font-medium text-amber-600">{formatPrice(c.stats?.total_spend || 0)}</td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {!loading && customers.length === 0 && (
              <div className="py-12 text-center text-muted-foreground">
                <Users className="mx-auto h-10 w-10 opacity-30 mb-2" />
                <p>Tidak ada pelanggan ditemukan</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
